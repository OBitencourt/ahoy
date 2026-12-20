"use client";

import { useAlerts } from "@/src/features/sharing/notifications";
import { api } from "@/src/lib/client";
import Image from "next/image";
import { useEffect, useState } from "react";
import ConversationList from "@/src/features/messages/conversationList";
import ConversationThread from "@/src/features/messages/conversationThread";
import type { Conversation } from "@/src/features/messages/messages";

export default function MessagesInbox({
  conversations: initialConversations,
  initialId,
}: {
  conversations: Conversation[];
  initialId?: string;
}) {
  const { updateCount } = useAlerts();
  const startId = initialConversations.some(({ id }) => id === initialId)
    ? initialId
    : initialConversations[0]?.id;

  const [conversations, setConversations] =
    useState<Conversation[]>(initialConversations);
  const [selectedId, setSelectedId] = useState<string | undefined>(startId);
  // Em ecrãs pequenos mostra-se a lista OU a conversa; no desktop aparecem lado a lado
  const [showThread, setShowThread] = useState<boolean>(
    Boolean(initialId && startId === initialId),
  );

  const selected = conversations.find(({ id }) => id === selectedId);

  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    async function refresh() {
      try {
        const list = await api<Conversation[]>("inbox");
        if (!live) return;
        const current = list.find((c) => c.id === selectedId);
        if (!current) {
          if (selectedId) setShowThread(false);
          setSelectedId(list[0]?.id);
        }
        if (
          current?.unread &&
          !document.hidden &&
          document.hasFocus() &&
          (showThread || window.matchMedia("(min-width:1024px)").matches)
        ) {
          const lastId = current.days.at(-1)?.messages.at(-1)?.id;
          const result = await api<{ messageCount: number }>("read", {
            id: current.id,
            lastId,
          });
          if (live) updateCount(result.messageCount);
          current.unread = false;
        }
        if (live) {
          setConversations(list);
          setError("");
        }
      } catch {
        if (live) setError("Não foi possível atualizar as conversas.");
      }
    }
    void refresh();
    const timer = setInterval(refresh, 5000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [selectedId, showThread, updateCount]);
  function selectConversation(id: string) {
    setSelectedId(id);
    setShowThread(true);
  }
  async function sendMessage(text: string) {
    if (!selected) return false;
    try {
      await api("send", { id: selected.id, text, nonce: crypto.randomUUID() });
      setError("");
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
    try {
      setConversations(await api<Conversation[]>("inbox"));
    } catch {
      setError("Mensagem enviada. A atualizar a conversa…");
    }
    return true;
  }
  return (
    <>
      <p role="status" hidden={!error}>
        {error}
      </p>
      <div className="flex h-[80dvh] min-h-140 overflow-hidden rounded-2xl border border-line bg-white lg:h-205.75">
        <div
          className={`${showThread ? "hidden" : "flex"} w-full min-w-0 flex-col lg:flex lg:w-90 lg:shrink-0 lg:border-r lg:border-line`}
        >
          <ConversationList
            conversations={conversations}
            selectedId={selectedId}
            onSelect={selectConversation}
          />
        </div>

        <div
          className={`${showThread ? "flex" : "hidden"} min-w-0 flex-1 lg:flex`}
        >
          {selected ? (
            <ConversationThread
              key={selected.id}
              conversation={selected}
              onSend={sendMessage}
              onBack={() => setShowThread(false)}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <Image
                src="/assets/message-circle.svg"
                width={28}
                height={28}
                alt=""
              />
              <p className="text-lg font-bold leading-[26px] text-on-teal">
                Ainda não tens conversas
              </p>
              <p className="max-w-80 text-sm font-normal leading-[22px] text-muted">
                Quando pedires um artefacto ou alguém pedir o teu, a conversa
                aparece aqui.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
