import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '../../components/Icon'
import { ApiError, generateBrief, type Brief, type RequestRow } from '../../lib/api'
import { isOpen } from '../../lib/options'
import { fmtDateTime, money } from '../../lib/time'

// "Before you go" (what Jorge acts on) shows first; the rest folds into "More details"
const BEFORE = [
  ['alertas', 'info'],
  ['preguntas', 'chat'],
  ['llevar', 'note'],
] as const
const MORE = [
  ['trabajo_probable', 'home'],
  ['en_las_fotos', 'camera'],
] as const
const VERDICT_ICON = { visitar: 'check', pedir_info: 'chat', no_encaja: 'info' } as const
// Jorge prefers jobs of about $350 or more (he sometimes takes smaller ones)
const PREFERRED_MIN = 350
const ERRORS = ['ai_failed', 'not_admin', 'not_configured', 'not_found']

/**
 * The AI project brief on Jorge's request page. The first time an open request is viewed,
 * it asks Claude to write one (no button needed); after that it shows the saved brief.
 * The brief and the whole card are always in Spanish (Jorge's language).
 */
export default function ProjectBrief({ request: r, onSaved }: { request: RequestRow; onSaved: (brief: Brief, at: string) => void }) {
  // The whole card is always in Spanish, like the brief Claude writes, whatever language the dashboard is in
  const { i18n } = useTranslation()
  const t = i18n.getFixedT('es')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const started = useRef('')

  const run = async () => {
    setBusy(true)
    setError('')
    try {
      const { brief, at } = await generateBrief(r.id)
      onSaved(brief, at)
    } catch (e) {
      const key = e instanceof ApiError ? e.message : 'ai_failed'
      setError(ERRORS.includes(key) ? key : 'ai_failed')
    } finally {
      setBusy(false)
    }
  }

  // Automatic: write the brief the first time an open request without one is opened
  useEffect(() => {
    if (r.ai_brief || !isOpen(r.status) || started.current === r.id) return
    started.current = r.id
    run()
  }, [r.id, r.ai_brief, r.status])

  const b = r.ai_brief
  return (
    <section className="brief" lang="es" aria-labelledby="brief-title" aria-busy={busy}>
      <div className="brief-head">
        <h2 id="brief-title" className="ai-tag">
          <Icon name="spark" size={16} /> {t('admin.brief.title')}
        </h2>
        {b && !busy && (
          <button type="button" className="link small" onClick={run}>
            {t('admin.brief.again')}
          </button>
        )}
      </div>

      {busy && (
        <p className="small" role="status" style={{ margin: '8px 0 0' }}>
          {t('admin.brief.working')}
        </p>
      )}
      {error && !busy && (
        <div role="alert" style={{ marginTop: 8 }}>
          <p className="small" style={{ margin: '0 0 8px' }}>
            {t(`admin.brief.err.${error}`)}
          </p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={run}>
            {t('admin.brief.retry')}
          </button>
        </div>
      )}
      {!b && !busy && !error && (
        <div style={{ marginTop: 8 }}>
          <p className="small" style={{ margin: '0 0 8px' }}>
            {t('admin.brief.closed')}
          </p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={run}>
            {t('admin.brief.make')}
          </button>
        </div>
      )}

      {b && !busy && (
        <div lang="es">
          {/* At a glance: the answer and the price */}
          <div className="brief-glance">
            <div className={`glance verdict v-${b.veredicto}`}>
              <span className="glance-label">{t('admin.brief.verdictLabel')}</span>
              <strong className="glance-main">
                <Icon name={VERDICT_ICON[b.veredicto]} size={20} /> {t(`admin.brief.verdict.${b.veredicto}`)}
              </strong>
              <span className="glance-why">{b.razon}</span>
            </div>
            {b.estimado && (
              <div className="glance">
                <span className="glance-label">{t('admin.brief.estimate')}</span>
                {b.estimado.disponible ? (
                  <>
                    <strong className="glance-main estimate-range">
                      {money(b.estimado.bajo)} – {money(b.estimado.alto)}
                    </strong>
                    {b.estimado.bajo < PREFERRED_MIN && (
                      <span className="glance-below">{t('admin.brief.belowMin', { amount: money(PREFERRED_MIN) })}</span>
                    )}
                  </>
                ) : (
                  <>
                    <strong className="glance-main">{t('admin.brief.noEstimate')}</strong>
                    <span className="glance-why">{b.estimado.falta_saber}</span>
                  </>
                )}
                <span className="glance-note">{t('admin.brief.estimateNote')}</span>
              </div>
            )}
          </div>

          <p className="brief-summary">{b.resumen}</p>

          {BEFORE.some(([k]) => b[k].length > 0) && (
            <>
              <h3 className="brief-section">{t('admin.brief.before')}</h3>
              {BEFORE.map(([k, icon]) => (
                <BriefList key={k} icon={icon} title={t(`admin.brief.lists.${k}`)} items={b[k]} warn={k === 'alertas'} />
              ))}
            </>
          )}

          <details className="brief-more">
            <summary>{t('admin.brief.more')}</summary>
            {b.estimado?.disponible && (
              <>
                {b.estimado.incluye && (
                  <div className="brief-list">
                    <h4>{t('admin.brief.includes')}</h4>
                    <p>{b.estimado.incluye}</p>
                  </div>
                )}
                <BriefList icon="plus" title={t('admin.brief.couldRise')} items={b.estimado.puede_subir} />
              </>
            )}
            {MORE.map(([k, icon]) => (
              <BriefList key={k} icon={icon} title={t(`admin.brief.lists.${k}`)} items={b[k]} />
            ))}
            {b.descripcion_es && (
              <div className="brief-list">
                <h4>{t('admin.brief.translated')}</h4>
                <p className="brief-quote">{b.descripcion_es}</p>
              </div>
            )}
          </details>

          <p className="tiny muted" style={{ margin: '12px 0 0' }}>
            {t('admin.brief.footer', {
              when: r.ai_brief_at ? fmtDateTime(r.ai_brief_at, 'es') : '',
              count: b.photos,
            })}
          </p>
        </div>
      )}
    </section>
  )
}

/** One short list in the brief, with an icon. Hidden when empty. */
function BriefList({ icon, title, items, warn = false }: { icon: string; title: string; items: string[]; warn?: boolean }) {
  if (!items.length) return null
  return (
    <div className={warn ? 'brief-list warn' : 'brief-list'}>
      <h4>
        <Icon name={icon} size={17} /> {title}
      </h4>
      <ul>
        {items.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </div>
  )
}
