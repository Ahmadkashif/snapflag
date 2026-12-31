/** One item as a shelf tag, with the flag before and after. */
export function Tag({ name, was, now, say }: { name: string; was: boolean; now: boolean; say?: string }) {
  const word = (v: boolean) => (v ? "Yes" : "No");
  return (
    <div className="tag">
      <p className="tag-name">{name}</p>
      <p className="flag" data-answer={now ? "allowed" : "barred"}>SNAP {was !== now && <><span className="sr">was </span><s>{word(was)}</s> </>}<b>{word(now)}</b></p>
      {say && <p className="tag-say">{say}</p>}
    </div>
  );
}
