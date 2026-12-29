import type { GenreDePeriode, Periode } from '../core/periode.ts'
import styles from './Dashboard.module.css'

const CHOIX: readonly (readonly [GenreDePeriode, string])[] = [
  ['toujours', 'Depuis toujours'],
  ['annee', 'Cette année'],
  ['annee-passee', 'L’an dernier'],
  ['dates', 'Entre deux dates'],
]

/**
 * Le choix de la période, sous le grand chiffre du tableau de bord (#803).
 *
 * « Entre deux dates » sert la saison : celle de l'hiver à cheval sur deux
 * années n'est la même pour personne, l'application n'en décide pas (§2).
 */
export function PeriodeDuBilan({
  periode,
  onChange,
  note,
}: {
  periode: Periode
  onChange: (periode: Periode) => void
  note: { sansDate: string | null; inversee: boolean } | null
}) {
  return (
    <div className={styles.periode}>
      <label className={styles.periodeChoix}>
        Période
        <select
          value={periode.genre}
          data-testid="bilan-periode"
          onChange={(e) => {
            onChange({ ...periode, genre: e.target.value as GenreDePeriode })
          }}
        >
          {CHOIX.map(([genre, nom]) => (
            <option key={genre} value={genre}>
              {nom}
            </option>
          ))}
        </select>
      </label>
      {periode.genre === 'dates' && (
        <div className={styles.periodeDates}>
          {(['du', 'au'] as const).map((borne) => (
            <label key={borne} className={styles.periodeChoix}>
              {borne === 'du' ? 'Du' : 'Au'}
              <input
                type="date"
                value={periode[borne]}
                aria-invalid={note?.inversee === true}
                data-testid={`bilan-periode-${borne}`}
                onChange={(e) => {
                  onChange({ ...periode, [borne]: e.target.value })
                }}
              />
            </label>
          ))}
        </div>
      )}
      {note && (
        <p className={styles.periodeNote} role="status" data-testid="bilan-periode-note">
          {note.inversee
            ? 'La date de fin est avant la date de début.'
            : [
                'Seul ce tableau de bord change : la carte, la liste et les suggestions comptent toutes vos sorties.',
                note.sansDate,
              ]
                .filter(Boolean)
                .join(' ')}
        </p>
      )}
    </div>
  )
}
