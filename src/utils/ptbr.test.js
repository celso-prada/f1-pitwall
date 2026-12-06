import { describe, it, expect } from 'vitest'
import { nationalityPt, sessionNamePt, categoryPt, flagPt, raceControlPt } from './ptbr'

describe('nacionalidade / sessão / categoria / bandeira', () => {
  it('nacionalidades', () => {
    expect(nationalityPt('Dutch')).toBe('holandês')
    expect(nationalityPt('Brazilian')).toBe('brasileiro')
    expect(nationalityPt('Klingon')).toBe('Klingon')
  })
  it('sessões', () => {
    expect(sessionNamePt('Qualifying')).toBe('Classificação')
    expect(sessionNamePt('Practice 2')).toBe('Treino Livre 2')
    expect(sessionNamePt('Sprint Qualifying')).toBe('Classificação Sprint')
    expect(sessionNamePt('Race')).toBe('Corrida')
    expect(sessionNamePt('Day 3')).toBe('Teste · Dia 3')
  })
  it('categoria e bandeira', () => {
    expect(categoryPt('Other')).toBe('Aviso')
    expect(categoryPt('SESSIONSTATUS')).toBe('Sessão')
    expect(flagPt('CHEQUERED')).toBe('quadriculada')
    expect(flagPt('double yellow')).toBe('amarela dupla')
  })
})

describe('raceControlPt — mensagens reais do GP de Abu Dhabi 2026', () => {
  it('frases inteiras', () => {
    expect(raceControlPt('CHEQUERED FLAG')).toBe('Bandeira quadriculada')
    expect(raceControlPt('GREEN LIGHT - PIT EXIT OPEN')).toBe('Luz verde — saída dos boxes aberta')
    expect(raceControlPt('SESSION FINISHED')).toBe('Sessão encerrada')
    expect(raceControlPt('FIRST CAR TO TAKE THE FLAG - CAR 12 (ANT)')).toBe('Primeiro a receber a bandeira — carro 12 (ANT)')
    expect(raceControlPt('DOUBLE YELLOW IN TRACK SECTOR 7')).toBe('Amarela dupla no setor 7')
    expect(raceControlPt('BLUE FLAG FOR CAR 18 (STR) TIMED AT 14:02:11')).toBe('Bandeira azul para carro 18 (STR)')
    expect(raceControlPt('RISK OF RAIN FOR F1 RACE IS 10%')).toBe('Risco de chuva para a corrida: 10%')
  })
  it('termos dos comissários', () => {
    expect(raceControlPt('FIA STEWARDS: Q1 INCIDENT INVOLVING CAR 81 (PIA) NO FURTHER ACTION'))
      .toBe('Comissários: Q1 incidente envolvendo carro 81 (PIA) sem ação adicional')
    expect(raceControlPt('CAR 6 (HAD) TIME 1:24.101 DELETED - TRACK LIMITS AT TURN 1 LAP 15 19:02:33'))
      .toBe('Carro 6 (HAD) tempo 1:24.101 anulado — limites de pista na curva 1 volta 15 19:02:33')
    expect(raceControlPt('CAR 44 (HAM) 5 SECOND TIME PENALTY - CAUSING A COLLISION'))
      .toBe('Carro 44 (HAM) punição de 5 segundos — causar colisão')
  })
  it('vocabulário real da corrida de Abu Dhabi 2026 (regras 2026)', () => {
    expect(raceControlPt('RACE START')).toBe('Largada')
    expect(raceControlPt('OVERTAKE ENABLED')).toBe('Modo ultrapassagem liberado')
    expect(raceControlPt('OVERTAKE DISABLED')).toBe('Modo ultrapassagem desativado')
    expect(raceControlPt('VSC DEPLOYED')).toBe('Safety car virtual acionado')
    expect(raceControlPt('VSC ENDING')).toBe('Safety car virtual terminando')
    expect(raceControlPt('PIT LANE CLEAR')).toBe('Pit lane liberado')
    expect(raceControlPt('MARSHALS ON TRACK AT PIT LANE')).toBe('Fiscais no pit lane')
    expect(raceControlPt('WAVED BLUE FLAG FOR CAR 11 (PER) TIMED AT 17:38:33')).toBe('Bandeira azul para carro 11 (PER)')
    expect(raceControlPt('BLACK AND WHITE FLAG FOR CAR 18 (STR) - TRACK LIMITS'))
      .toBe('Bandeira preta e branca (advertência) para carro 18 (STR) — limites de pista')
    expect(raceControlPt('RISK OF RAIN FOR THE F1 RACE IS 0%')).toBe('Risco de chuva para a corrida: 0%')
    expect(raceControlPt('CLEAR IN TRACK SECTOR 14 ')).toBe('Pista livre no setor 14')
    expect(raceControlPt('FIA STEWARDS: INCIDENT INVOLVING CAR 77 (CAM) WILL BE INVESTIGATED AFTER THE RACE - FAILING TO FOLLOW RACE DIRECTORS INSTRUCTIONS – PRACTICE START INFRINGEMENT (16:51:01)'))
      .toBe('Comissários: incidente envolvendo carro 77 (CAM) será investigado após a corrida — descumprir instruções do diretor de prova — infração na largada de treino (16:51:01)')
  })
  it('punições vistas na volta 40 (episódio do VSC)', () => {
    expect(raceControlPt('FIA STEWARDS: 5 SECOND TIME PENALTY FOR CAR 30 (LAW) - TRACK LIMITS'))
      .toBe('Comissários: punição de 5 segundos para o carro 30 (LAW) — limites de pista')
    expect(raceControlPt('FIA STEWARDS: PENALTY SERVED - 5 SECOND TIME PENALTY FOR CAR 18 (STR) - TRACK LIMITS'))
      .toBe('Comissários: punição cumprida — punição de 5 segundos para o carro 18 (STR) — limites de pista')
    expect(raceControlPt('MARSHALS ON TRACK AT TURN 10')).toBe('Fiscais na pista na curva 10')
    expect(raceControlPt('CAR 1 (NOR) LAP DELETED - TRACK LIMITS AT TURN 7 LAP 31 17:49:40 (PIT)'))
      .toBe('Carro 1 (NOR) volta anulada — limites de pista na curva 7 volta 31 17:49:40 (boxes)')
  })
  it('muito inglês sobrando → devolve o original', () => {
    const m = 'MEDICAL CAR DEPLOYED FOLLOWING SPECTATOR ASSISTANCE REQUIREMENT'
    expect(raceControlPt(m)).toBe(m)
  })
  it('vazio', () => expect(raceControlPt(null)).toBe(''))
})
