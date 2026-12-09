import type { ImgHTMLAttributes } from "react"

/** Preview stand-in for next/image. */
export default function Image({ priority, ...props }: ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean }) {
  void priority
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img {...props} />
}
