import Image from "next/image";

/** The icon-only logo, for the menu when it is shrunk to icons. */
export function LogoMark() {
  return (
    <>
      <Image src="/brand/consulsales-icon-on-white.svg" alt="" width={32} height={32} unoptimized className="size-8 rounded-md dark:hidden" />
      <Image src="/brand/consulsales-icon-on-black.svg" alt="" width={32} height={32} unoptimized className="hidden size-8 rounded-md ring-1 ring-secondary dark:block" />
    </>
  );
}
