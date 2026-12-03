/* The one card: a calm surface with an optional small label and title. */
export default function Panel({ label, title, right, children, className = '', accent, instruction }) {
  return (
    <section
      className={`glass flex flex-col p-5 ${className}`}
      style={accent ? { borderColor: `${accent}55` } : undefined}
    >
      {label && <span className="panel-label">{label}</span>}
      {instruction && <p className="mb-2 text-[13px] text-muted">{instruction}</p>}
      {title && (
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[20px] font-semibold text-fg">{title}</h2>
          {right && <span className="text-[13px] text-muted">{right}</span>}
        </div>
      )}
      {children}
    </section>
  )
}
