/**
 * Encodeur FIT minimal, pour fabriquer des fichiers de test.
 *
 * Écrire l'encodeur permet de vérifier que le décodeur suit bien la
 * structure décrite par la spécification — ce qu'il ne prouve pas, c'est
 * qu'un vrai fichier Garmin est conforme à ma lecture de cette
 * spécification. C'est la limite de l'exercice, et elle est assumée : le
 * lecteur n'a jamais vu de fichier de montre réel.
 */

export interface FitRecord {
  /** Secondes depuis l'époque FIT (31/12/1989). */
  timestamp?: number
  /** Précision GPS rapportée par la montre, en mètres (champ FIT 31). */
  gpsAccuracy?: number
  /** Degrés ; convertis en semicircles à l'encodage. */
  lat?: number
  lon?: number
  /** Mètres ; convertis à l'échelle FIT ((m + 500) × 5). */
  altitude?: number
  /** Le chronomètre s'arrête, ou repart, juste avant ce point. */
  chrono?: 'arret' | 'depart' | 'pause'
  /** Écrit l'heure sur les cinq bits de l'en-tête, sans champ timestamp. */
  heureCompressee?: boolean
}

export interface FitOptions {
  bigEndian?: boolean
  /** Ajoute un champ développeur à la définition, pour tester son saut. */
  developerField?: boolean
  /** Annonce plus de données que le fichier n'en contient. */
  truncate?: boolean
  /** Insère un message d'un autre type (session) avant les enregistrements. */
  withOtherMessage?: boolean
  /** Une séance par numéro de sport du profil FIT (#910). */
  sports?: number[]
}

const SEMICIRCLES_PER_DEGREE = 2 ** 31 / 180

function semicircles(degrees: number): number {
  return Math.round(degrees * SEMICIRCLES_PER_DEGREE)
}

class Writer {
  private readonly bytes: number[] = []

  u8(value: number): void {
    this.bytes.push(value & 0xff)
  }

  u16(value: number, littleEndian: boolean): void {
    const octets = [value & 0xff, (value >> 8) & 0xff]
    this.bytes.push(...(littleEndian ? octets : octets.reverse()))
  }

  u32(value: number, littleEndian: boolean): void {
    const octets = [
      value & 0xff,
      (value >>> 8) & 0xff,
      (value >>> 16) & 0xff,
      (value >>> 24) & 0xff,
    ]
    this.bytes.push(...(littleEndian ? octets : octets.reverse()))
  }

  i32(value: number, littleEndian: boolean): void {
    this.u32(value >>> 0, littleEndian)
  }

  ascii(text: string): void {
    for (const char of text) this.u8(char.charCodeAt(0))
  }

  toArray(): number[] {
    return this.bytes
  }
}

/** Fabrique un fichier FIT contenant les enregistrements donnés. */
export function buildFit(
  records: FitRecord[],
  options: FitOptions = {},
): ArrayBuffer {
  const le = !options.bigEndian
  const corps = new Writer()

  if (options.withOtherMessage) {
    // Définition d'un message « session » (18), puis une donnée : le lecteur
    // doit le traverser sans s'y intéresser.
    corps.u8(0x41) // définition, type local 1
    corps.u8(0)
    corps.u8(le ? 0 : 1)
    corps.u16(18, le)
    corps.u8(1)
    corps.u8(253) // timestamp
    corps.u8(4)
    corps.u8(0x86) // uint32
    corps.u8(0x01) // donnée, type local 1
    corps.u32(1_000, le)
  }

  for (const sport of options.sports ?? []) {
    corps.u8(0x42) // définition, type local 2
    corps.u8(0)
    corps.u8(le ? 0 : 1)
    corps.u16(18, le) // session
    corps.u8(1)
    corps.u8(5) // sport
    corps.u8(1)
    corps.u8(0x00) // enum
    corps.u8(0x02) // donnée, type local 2
    corps.u8(sport)
  }

  // Définition du message « record » (20) : timestamp, lat, lon, altitude,
  // et gps_accuracy — champ 31 du profil FIT, uint8, en mètres (issue #149).
  corps.u8(options.developerField ? 0x60 : 0x40) // définition, type local 0
  corps.u8(0)
  corps.u8(le ? 0 : 1)
  corps.u16(20, le)
  corps.u8(5)
  corps.u8(253)
  corps.u8(4)
  corps.u8(0x86) // uint32
  corps.u8(0)
  corps.u8(4)
  corps.u8(0x85) // sint32
  corps.u8(1)
  corps.u8(4)
  corps.u8(0x85) // sint32
  corps.u8(2)
  corps.u8(2)
  corps.u8(0x84) // uint16
  corps.u8(31)
  corps.u8(1)
  corps.u8(0x02) // uint8
  if (options.developerField) {
    corps.u8(1) // un champ développeur
    corps.u8(0) // numéro
    corps.u8(2) // taille
    corps.u8(0) // index de données développeur
  }

  if (records.some((r) => r.chrono)) {
    corps.u8(0x43) // définition, type local 3
    corps.u8(0)
    corps.u8(le ? 0 : 1)
    corps.u16(21, le) // event
    corps.u8(2)
    for (const champ of [0, 1]) {
      corps.u8(champ) // event, event_type
      corps.u8(1)
      corps.u8(0x00) // enum
    }
  }
  if (records.some((r) => r.heureCompressee)) {
    corps.u8(0x41) // définition, type local 1 : un record sans timestamp
    corps.u8(0)
    corps.u8(le ? 0 : 1)
    corps.u16(20, le)
    corps.u8(2)
    for (const champ of [0, 1]) {
      corps.u8(champ)
      corps.u8(4)
      corps.u8(0x85)
    }
  }
  const evenement = (type: number) => {
    corps.u8(0x03)
    corps.u8(0) // timer
    corps.u8(type)
  }

  for (const record of records) {
    if (record.chrono === 'arret' || record.chrono === 'pause') evenement(4) // stop_all
    if (record.chrono === 'depart' || record.chrono === 'pause') evenement(0) // start
    if (record.heureCompressee) {
      corps.u8(0x80 | (1 << 5) | ((record.timestamp ?? 0) & 0x1f))
      corps.i32(semicircles(record.lat ?? 0), le)
      corps.i32(semicircles(record.lon ?? 0), le)
      continue
    }
    corps.u8(0x00) // donnée, type local 0
    corps.u32(record.timestamp ?? 0xffffffff, le)
    corps.i32(
      record.lat === undefined ? 0x7fffffff : semicircles(record.lat),
      le,
    )
    corps.i32(
      record.lon === undefined ? 0x7fffffff : semicircles(record.lon),
      le,
    )
    corps.u16(
      record.altitude === undefined
        ? 0xffff
        : Math.round((record.altitude + 500) * 5),
      le,
    )
    // 0xFF = « invalide » dans le profil FIT.
    corps.u8(record.gpsAccuracy ?? 0xff)
    if (options.developerField) corps.u16(0, le)
  }

  const donnees = corps.toArray()
  const entete = new Writer()
  entete.u8(12)
  entete.u8(0x20)
  entete.u16(2140, true)
  entete.u32(options.truncate ? donnees.length + 64 : donnees.length, true)
  entete.ascii('.FIT')

  const tout = Uint8Array.from([...entete.toArray(), ...donnees])
  return tout.buffer
}

/** Fichier qui n'est pas un FIT du tout. */
export function notAFit(): ArrayBuffer {
  return Uint8Array.from(
    'ceci est un fichier texte'.split('').map((c) => c.charCodeAt(0)),
  ).buffer
}
