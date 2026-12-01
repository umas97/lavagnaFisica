// All visible strings of the app (SPEC §10.2). Components never contain text: they call t('key').
// Placeholders in braces ({version}) are filled by t().
export const it = {
  'app.nome': 'Lavagna di Fisica',
  'app.nomeBreve': 'Lavagna',

  'barra.impostazioni': 'Impostazioni',

  'lavagna.descrizione': 'Lavagna vuota.',
  'lavagna.segnaposto': 'Qui ci sarà la lavagna infinita.',

  'impostazioni.titolo': 'Impostazioni',
  'impostazioni.chiudi': 'Chiudi',
  'impostazioni.tema': 'Tema',
  'impostazioni.tema.automatico': 'Automatico (come il sistema)',
  'impostazioni.tema.chiaro': 'Chiaro',
  'impostazioni.tema.scuro': 'Scuro',
  'impostazioni.informazioni': 'Informazioni',
  'impostazioni.versione': 'Versione {version} del {date}',
  'impostazioni.licenza': 'Software libero con licenza GPL-3.0 o successive.',
  'impostazioni.privacy':
    'Nessun dato esce dal dispositivo: lavagne ed esercizi restano nel browser o nei file che scegli.',

  'pwa.aggiornamento': 'È disponibile una nuova versione.',
  'pwa.aggiorna': 'Aggiorna',
  'pwa.dopo': 'Più tardi',
  'pwa.prontaOffline': 'La lavagna ora funziona anche senza rete.',
  'pwa.ok': 'Ok',

  'errore.titolo': 'Qualcosa è andato storto',
  'errore.testo':
    'La lavagna ha incontrato un errore inatteso. Il lavoro salvato non è perso: ricarica la pagina per continuare.',
  'errore.ricarica': 'Ricarica',
  'errore.copiaDettagli': 'Copia i dettagli',
  'errore.copiati': 'Dettagli copiati',
} as const;

export type ChiaveTesto = keyof typeof it;
