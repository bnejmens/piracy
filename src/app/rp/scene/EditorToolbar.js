export default function EditorToolbar({
  onBold,
  onItalic,
  onUnderline,
  onStrike,
  onQuote,
  onCode,
  onUL,
  onOL,
  onCenter,
  onLeft,
  onRight,
  onH2,
  onHR,
  onSize,
  onLink,
  onImage,
  onPickColor,
  onYouTube,
  onVimeo,
  dialogueColor,
  onDialogue,
  onNpcDialogue,
}) {
  const Btn = ({ children, onClick, title }) => (
    <button type="button" title={title} aria-label={title} onClick={onClick}
      className="rounded-md bg-white/10 border border-white/15 text-white text-xs px-2 py-1 hover:bg-white/15">
      {children}
    </button>
  )
  const Sep = () => <span className="inline-block w-px h-4 bg-white/20 mx-1" />
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Btn onClick={onBold} title="Gras">B</Btn>
      <Btn onClick={onItalic} title="Italique"><i>I</i></Btn>
      <Btn onClick={onUnderline} title="Souligner"><u>U</u></Btn>
      <Btn onClick={onStrike} title="Barrer"><s>S</s></Btn>
      <Sep/>
      <Btn onClick={onQuote} title="Insérer une citation">Quote</Btn>
      <Btn onClick={onCode} title="Afficher du code">Code</Btn>
      <Sep/>
      <Btn onClick={onUL} title="Liste à puces (non numérotée)">UL</Btn>
      <Btn onClick={onOL} title="Liste numérotée">OL</Btn>
      <Sep/>
      <Btn onClick={onCenter} title="Centrer le texte">Ctr</Btn>
      <Btn onClick={onRight} title="Aligner à droite">→</Btn>
      <Btn onClick={onH2} title="Insérer un titre de niveau 2">H2</Btn>
      <Btn onClick={onHR} title="Insérer une ligne de séparation">HR</Btn>
      <Sep/>
      <Btn onClick={onSize} title="Taille du texte">Size</Btn>
      <Btn onClick={onLink} title="Insérer un lien">Lien</Btn>
      <Btn onClick={onImage} title="Insérer une image et choisir ses dimensions et sa forme">Img</Btn>
      <Btn onClick={onYouTube} title="Insérer une vidéo YouTube">YT</Btn>
      <Btn onClick={onPickColor} title="Choisir la couleur du texte">Couleur</Btn>
<Btn onClick={onLeft} title="Aligner à gauche">←</Btn>
      <Btn onClick={onVimeo} title="Insérer une vidéo Vimeo">Vimeo</Btn>
      {dialogueColor && (
        <Btn onClick={onDialogue} title={`Dialogue du personnage (${dialogueColor})`}>
          <span aria-hidden="true" className="mr-1 inline-block h-2.5 w-2.5 rounded-full border border-white/40"
            style={{ backgroundColor: dialogueColor }} />
          Dialogue
        </Btn>
      )}
      <Btn onClick={onNpcDialogue} title="Insérer un dialogue en gras"><strong>Dialogue PNJ</strong></Btn>
    </div>
  )
}
