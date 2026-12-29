import { useState } from "react";

/** A company's own website icon, loaded through Google's icon service. If it can't load, nothing shows. */
export function Logo({ site, size = 40 }: { site: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <img className="logo" src={`https://www.google.com/s2/favicons?domain=${site}&sz=128`} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

export const siteOf = (url: string) => new URL(url).hostname.split(".").slice(-2).join(".");
