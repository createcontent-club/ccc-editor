/**
 * Oznake šablona na jeziku videa (PLAN §29.42). Engine šalje `lang` (jezik govora, engine/ccc/lang.py) u render props;
 * CccEdit ga postavlja pre crtanja dece. Ključ je engleski tekst kakav je bio u šablonu, pa engleski video ostaje
 * bajt za bajt isti. `ctx` razdvaja isti engleski tekst sa različitim prevodom u različitim aplikacijama
 * (Instagram "Following" = "Segui già", TikTok "Following" = "Seguiti").
 * Novi jezik = novi rečnik ovde + Pack u engine/ccc/lang.py. Prevodi prate pravi interfejs aplikacije na tom jeziku.
 */

let LANG = 'en';

export const setLang = (lang?: string | null) => {
  LANG = (lang || 'en').toLowerCase().slice(0, 2);
};
export const lang = () => LANG;

const IT: Record<string, string> = {
  // naši šabloni
  STEP: 'PASSO',
  // vreme
  now: 'ora',
  '2m ago': '2 min fa',
  '2h': '2 h',
  '9:41 AM': '09:41',
  '9:12 AM': '09:12',
  Today: 'Oggi',
  FRI: 'VEN',
  // Instagram
  posts: 'post',
  followers: 'follower',
  following: 'seguiti',
  Follow: 'Segui',
  Following: 'Segui già',
  Message: 'Messaggio',
  'Message…': 'Messaggio…',
  'Message...': 'Messaggio...',
  Messages: 'Messaggi',
  'Edit profile': 'Modifica',
  'Share profile': 'Condividi profilo',
  Search: 'Cerca',
  Reels: 'Reel',
  'Sent automatically': 'Inviato automaticamente',
  Seen: 'Visualizzato',
  'Seen by': 'Visto da',
  'Active now': 'Attivo ora',
  Reply: 'Rispondi',
  Comments: 'Commenti',
  Post: 'Pubblica',
  'Add a comment…': 'Aggiungi un commento…',
  Views: 'Visualizzazioni',
  Activity: 'Attività',
  Home: 'Home',
  Inbox: 'Posta in arrivo',
  'Direct message': 'Messaggio diretto',
  'Ask anything…': 'Chiedi qualsiasi cosa…',
  Succeeded: 'Riuscito',
  Mon: 'Lun', Tue: 'Mar', Wed: 'Mer', Thu: 'Gio', Fri: 'Ven', Sat: 'Sab', Sun: 'Dom',
  Hire: 'Assumi',
  Hired: 'Assunto',
  Insights: 'Statistiche',
  'Last 30 days': 'Ultimi 30 giorni',
  'Shown first': 'Mostrato per primo',
  'Send message': 'Invia messaggio',
  Viewers: 'Spettatori',
  'Original audio': 'Audio originale',
  'New lead': 'Nuovo contatto',
  Lead: 'Contatto',
  'Your story': 'La tua storia',
  Requests: 'Richieste',
  PROFILE: 'PROFILO',
  'BREAKING NEWS': "ULTIM'ORA",
  NEWS: 'NOTIZIE',
  'Balance · Last Month': 'Saldo · Mese scorso',
  NEW: 'NUOVO',
  New: 'Nuovo',
  SKILL: 'SKILL',
  unread: 'da leggere',
  'Just now': 'Proprio ora',
  'original sound': 'suono originale',
  // primeri sadržaja kad plan ne da svoj tekst
  'Instagram Post': 'Post di Instagram',
  'Lead follow-up': 'Follow-up contatti',
  'Weekly Report': 'Report settimanale',
  'This changed everything': 'Questo ha cambiato tutto',
  'This one change doubled my sales #smallbusiness': 'Questo cambiamento ha raddoppiato le mie vendite #piccoleimprese',
  'Friday, November 14': 'venerdì 14 novembre',
  'November 2026': 'novembre 2026',
  'Oct 15 – Nov 13': '15 ott – 13 nov',
  // TikTok
  'tiktok:Following': 'Seguiti',
  'For You': 'Per te',
  // Gmail / Outlook
  'Search mail': 'Cerca nella posta',
  Compose: 'Scrivi',
  Starred: 'Speciali',
  Snoozed: 'Posticipati',
  Sent: 'Inviati',
  'Sent Items': 'Posta inviata',
  Drafts: 'Bozze',
  Archive: 'Archivio',
  Send: 'Invia',
  Undo: 'Annulla',
  'Message sent': 'Messaggio inviato',
  // automatizacije (Zapier, Make)
  Error: 'Errore',
  Success: 'Riuscito',
  'Running…': 'In esecuzione…',
  // pretraga i AI
  Sources: 'Fonti',
  Answer: 'Risposta',
  Research: 'Ricerca',
  'AI Overview': 'Panoramica AI',
  'How can I help you today?': 'Come posso aiutarti oggi?',
  'How can I help,': 'Come posso aiutarti,',
  'What can I help with?': 'Come posso aiutarti?',
  'Ask anything': 'Chiedi qualsiasi cosa',
  'Ask a follow-up': 'Fai una domanda di approfondimento',
  'Ask Gemini': 'Chiedi a Gemini',
  Hello: 'Ciao',
  'Hello, there': 'Ciao',
  today: 'oggi',
  'Good afternoon': 'Buon pomeriggio',
  'New Message': 'Nuovo messaggio',
  Subject: 'Oggetto',
  You: 'Tu',
  'Untitled spreadsheet': 'Foglio di lavoro senza titolo',
  Workspace: 'Spazio di lavoro',
  'AI Mode': 'Modalità AI',
  All: 'Tutti',
  Images: 'Immagini',
  Videos: 'Video',
  News: 'Notizie',
  Campaigns: 'Campagne',
  'Top content': 'Contenuti principali',
  // Slack
  Channels: 'Canali',
  Threads: 'Thread',
  // Canva, CapCut
  Share: 'Condividi',
  Export: 'Esporta',
  Text: 'Testo',
  // Meta Ads
  Campaign: 'Campagna',
  'Amount spent': 'Importo speso',
  Results: 'Risultati',
  'Cost/result': 'Costo per risultato',
  // YouTube Studio
  'Watch time (hours)': 'Tempo di visualizzazione (ore)',
  Subscribers: 'Iscritti',
  Dashboard: 'Dashboard',
  Content: 'Contenuti',
  Analytics: 'Statistiche',
  Earn: 'Guadagna',
  // prodavnice, plaćanja, CRM
  Balances: 'Saldi',
  Transactions: 'Transazioni',
  Customers: 'Clienti',
  Products: 'Prodotti',
  Orders: 'Ordini',
  Sales: 'Vendite',
  Contacts: 'Contatti',
  Companies: 'Aziende',
  Deals: 'Trattative',
  Reports: 'Report',
  Settings: 'Impostazioni',
  Explore: 'Esplora',
  Advertising: 'Pubblicità',
  Wallet: 'Portafoglio',
  Payments: 'Pagamenti',
  Audience: 'Pubblico',
  Grow: 'Crescita',
  Posts: 'Post',
  Projects: 'Progetti',
  'My issues': 'I miei ticket',
  'Gross volume': 'Volume lordo',
  'Total sales': 'Vendite totali',
  Revenue: 'Entrate',
  'Net revenue': 'Entrate nette',
  'Recent sales': 'Vendite recenti',
  'New purchases': 'Nuovi acquisti',
  'Recent activity': 'Attività recente',
  'PayPal balance': 'Saldo PayPal',
  Users: 'Utenti',
  'Top pages': 'Pagine principali',
  'New subscribers': 'Nuovi iscritti',
  Paid: 'Pagato',
  Purchased: 'Acquistato',
  Completed: 'Completato',
  Active: 'Attivo',
};

const DICTS: Record<string, Record<string, string>> = {it: IT};

/** Tekst šablona na jeziku videa; bez prevoda ostaje kako je napisan (i podaci klijenta, koji su već na jeziku videa). */
export const t = (en: string, ctx?: string): string => {
  const d = DICTS[LANG];
  if (!d) return en;
  return (ctx && d[`${ctx}:${en}`]) || d[en] || en;
};
