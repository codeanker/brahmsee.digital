/** Sammelüberweisung als SEPA-Datei (pain.001.001.09), wie sie das Online-Banking einliest */
type Konto = { inhaber: string; iban: string }
export type Ueberweisung = Konto & { betrag: number; zweck: string }

const umlaute: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' }

/** Banken nehmen nur einen kleinen Zeichensatz an. Damit ist auch nichts dabei, was in XML eine Bedeutung hat. */
export const sepaText = (text: string, laenge: number) =>
  text
    .replace(/[äöüÄÖÜß]/g, (zeichen) => umlaute[zeichen] ?? zeichen)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9 /?:().,'+-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, laenge)

const euro = (cent: number) => `${Math.floor(cent / 100)}.${String(cent % 100).padStart(2, '0')}`

/** Fasst mehrere Beträge an dieselbe Kontonummer zu einer Überweisung zusammen */
export function fasseUeberweisungen(posten: readonly (Konto & { betrag: number })[], zweck: string): Ueberweisung[] {
  const je = new Map<string, Ueberweisung>()
  for (const { inhaber, iban, betrag } of posten) {
    const vorhanden = je.get(iban)
    if (vorhanden) vorhanden.betrag += betrag
    else je.set(iban, { inhaber, iban, betrag, zweck })
  }
  return Array.from(je.values())
}

export function sepaDatei(
  { id, erstelltAm, ausfuehrenAm, konto }: { id: string; erstelltAm: Date; ausfuehrenAm: Date; konto: Konto },
  ueberweisungen: readonly Ueberweisung[]
) {
  // Die Kennung darf höchstens 35 Zeichen haben
  const kennung = id.replaceAll('-', '')
  const summe = euro(ueberweisungen.reduce((n, { betrag }) => n + betrag, 0))
  const name = sepaText(konto.inhaber, 70)
  const zeilen = ueberweisungen.map(
    ({ inhaber, iban, betrag, zweck }, i) => `      <CdtTrfTxInf>
        <PmtId><EndToEndId>${kennung.slice(0, 28)}-${i + 1}</EndToEndId></PmtId>
        <Amt><InstdAmt Ccy="EUR">${euro(betrag)}</InstdAmt></Amt>
        <Cdtr><Nm>${sepaText(inhaber, 70)}</Nm></Cdtr>
        <CdtrAcct><Id><IBAN>${iban}</IBAN></Id></CdtrAcct>
        <RmtInf><Ustrd>${sepaText(zweck, 140)}</Ustrd></RmtInf>
      </CdtTrfTxInf>`
  )
  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>${kennung}</MsgId>
      <CreDtTm>${erstelltAm.toISOString().slice(0, 19)}Z</CreDtTm>
      <NbOfTxs>${ueberweisungen.length}</NbOfTxs>
      <CtrlSum>${summe}</CtrlSum>
      <InitgPty><Nm>${name}</Nm></InitgPty>
    </GrpHdr>
    <PmtInf>
      <PmtInfId>${kennung}</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <NbOfTxs>${ueberweisungen.length}</NbOfTxs>
      <CtrlSum>${summe}</CtrlSum>
      <PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl></PmtTpInf>
      <ReqdExctnDt><Dt>${ausfuehrenAm.toISOString().slice(0, 10)}</Dt></ReqdExctnDt>
      <Dbtr><Nm>${name}</Nm></Dbtr>
      <DbtrAcct><Id><IBAN>${konto.iban}</IBAN></Id></DbtrAcct>
      <DbtrAgt><FinInstnId><Othr><Id>NOTPROVIDED</Id></Othr></FinInstnId></DbtrAgt>
      <ChrgBr>SLEV</ChrgBr>
${zeilen.join('\n')}
    </PmtInf>
  </CstmrCdtTrfInitn>
</Document>
`
}
