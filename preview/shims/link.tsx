import type { AnchorHTMLAttributes } from "react"

/** Preview stand-in for next/link: maps app routes to in-page hashes. */
const toHash = (href: string) => (href.startsWith("/supporters") ? "#supporters" : href.startsWith("/") ? "#lab" : href)

export default function Link({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { prefetch, ...rest } = props as typeof props & { prefetch?: boolean }
  return <a href={toHash(href)} {...rest} />
}
