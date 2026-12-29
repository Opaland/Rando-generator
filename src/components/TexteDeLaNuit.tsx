/** Un texte de la nuit (#794), toujours avec son auteur et ses sources. */
export function TexteDeLaNuit({
  texte,
  className,
  testid,
}: {
  texte: { texte: string; sources: string[] } | null
  className: string | undefined
  testid: string
}) {
  if (!texte) return null
  return (
    <div data-testid={testid}>
      <p className={className}>{texte.texte}</p>
      <p className={className}>
        Texte écrit par Claude, une IA, à partir de données publiques : {texte.sources.join(' ; ')}
      </p>
    </div>
  )
}
