const buildTimestamp = process.env.NEXT_PUBLIC_BUILD_TIMESTAMP

function formatBuildTimestamp(value?: string) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('pt-PT', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Lisbon',
  }).format(date)
}

export function Footer() {
  const updated = formatBuildTimestamp(buildTimestamp)

  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-[1260px] p-6 flex flex-wrap justify-between gap-x-6 gap-y-2 text-[13px] text-muted-foreground">
        <span>
          Dados obtidos de{' '}
          <a href="https://portugalrunning.com" target="_blank" rel="noopener noreferrer" className="text-brand-fg hover:underline">
            portugalrunning.com
          </a>
          {updated && <> · Atualizado a {updated}</>}
        </span>
        <span>
          Contacto:{' '}
          <a href="mailto:inbox@portugalruncalendar.com" className="text-brand-fg hover:underline">
            inbox@portugalruncalendar.com
          </a>
        </span>
      </div>
    </footer>
  )
}
