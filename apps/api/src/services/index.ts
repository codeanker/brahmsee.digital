import { router } from '../trpc.js'
import { abrechnungRouter } from './abrechnung/abrechnung.router.js'
import { accessRouter } from './access/access.router.js'

import { accountRouter } from './account/account.router.js'
import { activityRouter } from './activity/activity.routes.js'
import { addressRouter } from './address/address.router.js'
import { anmeldungRouter } from './anmeldung/anmeldung.router.js'
import { anmeldungLinkRouter } from './anmeldungLink/anmeldungLink.router.js'
import { anwesenheitRouter } from './anwesenheit/anwesenheit.router.js'
import { authenticationRouter } from './authentication/authentication.router.js'
import { crewRouter } from './crew/crew.router.js'
import { customFieldsRouter } from './customFields/customFields.router.js'
import { emailRouter } from './email/email.router.js'
import { faqsRouter } from './faqs/faqs.router.js'
import { fileRouter } from './file/file.router.js'
import { finanzenRouter } from './finanzen/finanzen.router.js'
import { gliederungRouter } from './gliederung/gliederung.router.js'
import { ortRouter } from './ort/ort.router.js'
import { personRouter } from './person/person.router.js'
import { programRouter } from './program/program.router.js'
import { reisekostenRouter } from './reisekosten/reisekosten.router.js'
import { rolleRouter } from './rolle/rolle.router.js'
import { searchRouter } from './search/search.router.js'
import { systemRouter } from './system/system.router.js'
import { tableFilterRouter } from './tableFilter/tableFilter.router.js'
import { tshirtRouter } from './tshirt/tshirt.router.js'
import { unterbringungRouter } from './unterbringung/unterbringung.router.js'
import { unterveranstaltungRouter } from './unterveranstaltung/unterveranstaltung.router.js'
import { veranstaltungRouter } from './veranstaltung/veranstaltung.router.js'
import { verpflegungRouter } from './verpflegung/verpflegung.router.js'
import { zeltRouter } from './zelt/zelt.router.js'
// Add Imports here - do not delete this line

export const serviceRouter = router({
  person: personRouter,
  authentication: authenticationRouter,
  gliederung: gliederungRouter,
  account: accountRouter,
  anmeldung: anmeldungRouter,
  veranstaltung: veranstaltungRouter,
  unterveranstaltung: unterveranstaltungRouter,
  ort: ortRouter,
  activity: activityRouter,
  search: searchRouter,
  system: systemRouter,
  customFields: customFieldsRouter,
  file: fileRouter,
  address: addressRouter,
  faq: faqsRouter,
  program: programRouter,
  anmeldungLink: anmeldungLinkRouter,
  access: accessRouter,
  tableFilter: tableFilterRouter,
  anwesenheit: anwesenheitRouter,
  rolle: rolleRouter,
  unterbringung: unterbringungRouter,
  zelt: zeltRouter,
  verpflegung: verpflegungRouter,
  crew: crewRouter,
  tshirt: tshirtRouter,
  finanzen: finanzenRouter,
  abrechnung: abrechnungRouter,
  reisekosten: reisekostenRouter,
  email: emailRouter,
  // Add Routers here - do not delete this line
})
