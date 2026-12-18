import Image, { type ImageProps } from "next/image";

type Props = Omit<ImageProps, "src" | "unoptimized"> & { src: string };

export default function MediaImage({ src, alt, ...props }: Props) {
  const canOptimize =
    src.startsWith("/assets/") ||
    src.startsWith("https://lh3.googleusercontent.com/");
  // Private API URLs and local previews load directly in the browser, with its current session.
  return <Image {...props} src={src} alt={alt} unoptimized={!canOptimize} />;
}
