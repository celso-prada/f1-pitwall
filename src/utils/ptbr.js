// Tradução para PT-BR do que chega em inglês das fontes (Jolpica, feed oficial).
// Funções puras e tolerantes: o que não reconhecem devolvem como veio.

const NATIONALITY = {
  Dutch: 'holandês', British: 'britânico', Brazilian: 'brasileiro', Spanish: 'espanhol',
  German: 'alemão', French: 'francês', Italian: 'italiano', Monegasque: 'monegasco',
  Mexican: 'mexicano', Australian: 'australiano', Finnish: 'finlandês', Canadian: 'canadense',
  Japanese: 'japonês', Chinese: 'chinês', Thai: 'tailandês', Danish: 'dinamarquês',
  American: 'norte-americano', 'New Zealander': 'neozelandês', Argentine: 'argentino',
  Argentinian: 'argentino', Austrian: 'austríaco', Belgian: 'belga', Swiss: 'suíço',
  Swedish: 'sueco', Polish: 'polonês', Russian: 'russo', Venezuelan: 'venezuelano',
  Colombian: 'colombiano', Indian: 'indiano', Indonesian: 'indonésio', Portuguese: 'português',
  Irish: 'irlandês', Hungarian: 'húngaro', Czech: 'tcheco', 'South African': 'sul-africano',
  Chilean: 'chileno', Uruguayan: 'uruguaio', Malaysian: 'malaio', Estonian: 'estoniano',
  'East German': 'alemão-oriental', Liechtensteiner: 'liechtensteiniense', Rhodesian: 'rodesiano',
  Emirati: 'emiradense', Israeli: 'israelense', Moroccan: 'marroquino',
}

export function nationalityPt(nat) {
  if (!nat) return ''
  return NATIONALITY[nat] ?? nat
}

const SESSION = [
  [/^practice\s*(\d)$/i, 'Treino Livre $1'],
  [/^free practice\s*(\d)$/i, 'Treino Livre $1'],
  [/^sprint (qualifying|shootout)$/i, 'Classificação Sprint'],
  [/^qualifying$/i, 'Classificação'],
  [/^sprint$/i, 'Sprint'],
  [/^race$/i, 'Corrida'],
  [/^day\s*(\d)$/i, 'Teste · Dia $1'],
]

export function sessionNamePt(name) {
  if (!name) return ''
  for (const [re, out] of SESSION) if (re.test(name.trim())) return name.trim().replace(re, out)
  return name
}

const CATEGORY = {
  Flag: 'Bandeira', SafetyCar: 'Safety car', Drs: 'DRS', Other: 'Aviso',
  CarEvent: 'Ocorrência', SessionStatus: 'Sessão',
}
export function categoryPt(cat) {
  if (!cat) return ''
  return CATEGORY[cat] ?? CATEGORY[Object.keys(CATEGORY).find(k => k.toLowerCase() === String(cat).toLowerCase())] ?? cat
}

const FLAG = {
  GREEN: 'verde', YELLOW: 'amarela', 'DOUBLE YELLOW': 'amarela dupla', RED: 'vermelha',
  BLUE: 'azul', CLEAR: 'pista livre', CHEQUERED: 'quadriculada', BLACK: 'preta',
  'BLACK AND WHITE': 'preta e branca', 'BLACK AND ORANGE': 'preta e laranja',
}
export function flagPt(flag) {
  if (!flag) return ''
  return FLAG[String(flag).toUpperCase()] ?? flag
}

// Mensagens da direção de prova. Primeiro frases inteiras conhecidas (fica
// natural); depois troca termos frequentes. O original vai no `title` da UI.
const WHOLE = [
  [/^CHEQUERED FLAG$/, 'Bandeira quadriculada'],
  [/^GREEN LIGHT - PIT EXIT OPEN$/, 'Luz verde — saída dos boxes aberta'],
  [/^PIT EXIT OPEN$/, 'Saída dos boxes aberta'],
  [/^PIT EXIT CLOSED$/, 'Saída dos boxes fechada'],
  [/^PIT ENTRY CLOSED$/, 'Entrada dos boxes fechada'],
  [/^PIT ENTRY OPEN$/, 'Entrada dos boxes aberta'],
  [/^SESSION FINISHED$/, 'Sessão encerrada'],
  [/^SESSION STARTED$/, 'Sessão iniciada'],
  [/^SESSION WILL RESUME AT (\S+)$/, 'A sessão será retomada às $1'],
  [/^SESSION SUSPENDED$/, 'Sessão suspensa'],
  [/^RED FLAG$/, 'Bandeira vermelha'],
  [/^TRACK CLEAR$/, 'Pista liberada'],
  [/^SAFETY CAR DEPLOYED$/, 'Safety car na pista'],
  [/^SAFETY CAR IN THIS LAP$/, 'Safety car entra nos boxes nesta volta'],
  [/^SAFETY CAR ENDING$/, 'Safety car terminando'],
  [/^VIRTUAL SAFETY CAR DEPLOYED$/, 'Safety car virtual acionado'],
  [/^VIRTUAL SAFETY CAR ENDING$/, 'Safety car virtual terminando'],
  [/^DRS ENABLED$/, 'DRS habilitado'],
  [/^DRS DISABLED$/, 'DRS desabilitado'],
  [/^LAPPED CARS MAY NOW OVERTAKE$/, 'Retardatários já podem ultrapassar'],
  [/^LAPPED CARS WILL NOT BE ALLOWED TO OVERTAKE$/, 'Retardatários não poderão ultrapassar'],
  [/^FIRST CAR TO TAKE THE FLAG - (CAR \d+ \(\w+\))$/, 'Primeiro a receber a bandeira — $1'],
  // Vocabulário visto ao vivo no GP de Abu Dhabi 2026 (regras 2026: o "modo
  // ultrapassagem" substitui o DRS nas mensagens da direção de prova).
  [/^RACE START$/, 'Largada'],
  [/^OVERTAKE ENABLED$/, 'Modo ultrapassagem liberado'],
  [/^OVERTAKE DISABLED$/, 'Modo ultrapassagem desativado'],
  [/^VSC DEPLOYED$/, 'Safety car virtual acionado'],
  [/^VSC ENDING$/, 'Safety car virtual terminando'],
  [/^PIT LANE CLEAR$/, 'Pit lane liberado'],
  [/^MARSHALS ON TRACK AT PIT LANE$/, 'Fiscais no pit lane'],
  [/^MARSHALS ON TRACK AT TURN (\d+)$/, 'Fiscais na pista na curva $1'],
  [/^MARSHALS ON TRACK$/, 'Fiscais na pista'],
  [/^BLACK AND WHITE FLAG FOR (CAR \d+ \(\w+\)) - TRACK LIMITS$/, 'Bandeira preta e branca (advertência) para $1 — limites de pista'],
  [/^WAVED BLUE FLAG FOR (CAR \d+ \(\w+\))(?: TIMED AT \S+)?$/, 'Bandeira azul para $1'],
  [/^RISK OF RAIN FOR (?:THE )?(?:F1 )?([A-Z ]+?) IS (\d+%)$/, (_, s, p) => `Risco de chuva para ${({ RACE: 'a corrida', QUALIFYING: 'a classificação', SPRINT: 'a sprint', 'SPRINT QUALIFYING': 'a classificação sprint' })[s] ?? s.toLowerCase()}: ${p}`],
  [/^(DOUBLE YELLOW|YELLOW|CLEAR) IN TRACK SECTOR (\d+)$/, (_, f, s) => `${f === 'CLEAR' ? 'Pista livre' : f === 'YELLOW' ? 'Amarela' : 'Amarela dupla'} no setor ${s}`],
  [/^BLUE FLAG FOR (CAR \d+ \(\w+\))(?: TIMED AT \S+)?$/, 'Bandeira azul para $1'],
  [/^TRACK SURFACE SLIPPERY IN TURN (\d+)$/, 'Pista escorregadia na curva $1'],
]

const TERMS = [
  [/\bFIA STEWARDS:\s*/g, 'Comissários: '],
  [/\bINCIDENT INVOLVING\b/g, 'incidente envolvendo'],
  [/\bNO FURTHER ACTION\b/g, 'sem ação adicional'],
  [/\bNO FURTHER INVESTIGATION\b/g, 'sem nova investigação'],
  [/\bUNDER INVESTIGATION\b/g, 'sob investigação'],
  [/\bWILL BE INVESTIGATED AFTER THE (RACE|SESSION)\b/g, (_, w) => `será investigado após ${w === 'RACE' ? 'a corrida' : 'a sessão'}`],
  [/\bNOTED\b/g, 'registrado'],
  [/\bREVIEWED\b/g, 'analisado'],
  [/\b(\d+) SECOND TIME PENALTY\b/g, 'punição de $1 segundos'],
  [/\bDRIVE THROUGH PENALTY\b/g, 'punição de drive-through'],
  [/\bSTOP AND GO PENALTY\b/g, 'punição de stop-and-go'],
  [/\bGRID PENALTY\b/g, 'punição no grid'],
  [/\bTIME (\d+:\d{2}\.\d{3}) DELETED\b/g, 'tempo $1 anulado'],
  [/\bLAP TIME DELETED\b/g, 'tempo de volta anulado'],
  [/\bLAP DELETED\b/g, 'volta anulada'],
  [/\(PIT\)/g, '(boxes)'],
  [/\bTRACK LIMITS\b/g, 'limites de pista'],
  [/\bFAILING TO FOLLOW RACE DIRECTORS? INSTRUCTIONS\b/g, 'descumprir instruções do diretor de prova'],
  [/\bPRACTICE START INFRINGEMENT\b/g, 'infração na largada de treino'],
  [/\bLEAVING THE TRACK AND GAINING AN ADVANTAGE\b/g, 'sair da pista e ganhar vantagem'],
  [/\bCAUSING A COLLISION\b/g, 'causar colisão'],
  [/\bFORCING ANOTHER DRIVER OFF THE TRACK\b/g, 'forçar outro piloto para fora da pista'],
  [/\bIMPEDING\b/g, 'atrapalhar'],
  [/\bUNSAFE RELEASE\b/g, 'liberação insegura'],
  [/\bPIT LANE SPEEDING\b/g, 'excesso de velocidade nos boxes'],
  [/\bSPEEDING IN THE PIT LANE\b/g, 'excesso de velocidade nos boxes'],
  [/\bFALSE START\b/g, 'largada queimada'],
  [/\bPENALTY SERVED\b/g, 'punição cumprida'],
  [/\bFOR CARS? (\d+)/g, 'para o carro $1'],
  [/\bAT TURN (\d+)/g, 'na curva $1'],
  [/\bTURN (\d+)/g, 'curva $1'],
  [/\bLAP (\d+)/g, 'volta $1'],
  [/\bCARS (\d+)/g, 'carros $1'],
  [/\bCAR (\d+)/g, 'carro $1'],
  [/\bAND\b/g, 'e'],
  [/\bFOR\b/g, 'por'],
  [/\bIN\b/g, 'no'],
]

const sentence = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s

export function raceControlPt(message) {
  if (!message) return ''
  const msg = String(message).trim().replace(/\s+/g, ' ')
  const up = msg.toUpperCase()
  for (const [re, out] of WHOLE) {
    if (re.test(up)) return sentence(typeof out === 'function' ? up.replace(re, out) : up.replace(re, out).replace(/\bCAR (\d+)/g, 'carro $1'))
  }
  let t = up
  for (const [re, out] of TERMS) t = t.replace(re, out)
  // Ainda sobrou muito inglês? Então mostra o original (meia tradução confunde).
  const leftover = (t.match(/\b[A-Z]{4,}\b/g) ?? []).filter(w => !/^[A-Z]{3}$/.test(w))
  if (leftover.length > 2) return msg
  return sentence(t.replace(/ [-–] /g, ' — '))
}
