"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signupSchema, type SignupFormData } from "../../../../src/utils/auth";
import { signUp } from "@/src/lib/auth-client";

export default function SignupPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | undefined>(undefined);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
  }); 

  async function onSubmit(data: SignupFormData) {
    setServerError(undefined);

    const { name, email, password } = data;
    const result = await signUp.email({ name, email, password });
    if (result.error) {
      setServerError(result.error.message);
      return;
    }
    router.replace("/explorar");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-16">
      <div className="w-full max-w-xl">
        <div className="rounded-2xl  p-[2px]">
          <div className="rounded-2xl border border-line px-8 py-10 sm:px-12 sm:py-12">
            <h1 className="text-center font-ui text-4xl font-bold text-ink sm:text-5xl">
              Criar conta
            </h1>
            <p className="mt-3 text-center text-base text-muted sm:text-lg">
              Cria um perfil para partilhares os teus artefactos.
            </p>

            {serverError && (
              <div className="mt-8 rounded-lg border border-red-500/40 bg-red-500/10 px-5 py-3 text-base text-red-400">
                {serverError}
              </div>
            )}

            <form
              onSubmit={handleSubmit(onSubmit)}
              className="mt-10 flex flex-col gap-6"
            >
              <div>
                <label
                  htmlFor="name"
                  className="mb-2 block text-base font-medium text-ink"
                >
                  Nome
                </label>
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  {...register("name")}
                  className={`h-13 w-full rounded-lg border  px-5 text-base text-ink outline-none placeholder:text-muted focus:border-navy ${
                    errors.name ? "border-red-500" : "border-line"
                  }`}
                  placeholder="O teu nome"
                />
                {errors.name && (
                  <p className="mt-1.5 text-sm text-red-500">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-base font-medium text-ink"
                >
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  {...register("email")}
                  className={`h-13 w-full rounded-lg border  px-5 text-base text-ink outline-none placeholder:text-muted focus:border-navy ${
                    errors.email ? "border-red-500" : "border-line"
                  }`}
                  placeholder="nome@exemplo.pt"
                />
                {errors.email && (
                  <p className="mt-1.5 text-sm text-red-500">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-base font-medium text-ink"
                >
                  Palavra-passe
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    {...register("password")}
                    className={`h-13 w-full rounded-lg border  px-5 pr-14 text-base text-ink outline-none placeholder:text-muted focus:border-navy ${
                      errors.password
                        ? "border-red-500"
                        : "border-line"
                    }`}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted hover:text-ink"
                  >
                    {showPassword ? "Ocultar" : "Mostrar"}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1.5 text-sm text-red-500">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-2 block text-base font-medium text-ink"
                >
                  Confirmar palavra-passe
                </label>
                <input
                  id="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  {...register("confirmPassword")}
                  className={`h-13 w-full rounded-lg border  px-5 text-base text-ink outline-none placeholder:text-muted focus:border-navy ${
                    errors.confirmPassword
                      ? "border-red-500"
                      : "border-line"
                  }`}
                  placeholder="••••••••"
                />
                {errors.confirmPassword && (
                  <p className="mt-1.5 text-sm text-red-500">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <div>
                <label className="flex items-start gap-3 text-base text-ink">
                  <input
                    type="checkbox"
                    {...register("acceptTerms")}
                    className="mt-1 h-5 w-5 shrink-0 accent-navy"
                  />
                  <span>
                    Aceito os{" "}
                    <Link
                      href="/terms"
                      className="text-navy hover:underline"
                    >
                      Termos de utilização
                    </Link>{" "}
                    e a{" "}
                    <Link
                      href="/privacy"
                      className="text-navy hover:underline"
                    >
                      Política de privacidade
                    </Link>
                  </span>
                </label>
                {errors.acceptTerms && (
                  <p className="mt-1.5 text-sm text-red-500">
                    {errors.acceptTerms.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-4 flex h-14 items-center justify-center rounded-lg bg-teal text-base font-semibold text-ink transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isSubmitting ? "A criar conta…" : "Criar conta"}
              </button>
            </form>

            <p className="mt-8 text-center text-base text-muted">
              Já tens conta?{" "}
              <Link
                href="/login"
                className="font-semibold text-navy hover:underline"
              >
                Entrar
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
