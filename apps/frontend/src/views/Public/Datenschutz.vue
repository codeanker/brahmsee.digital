<script setup lang="ts">
import RechtlicheSeite from '@/components/oeffentlich/RechtlicheSeite.vue'

const abschnitte = [
  { id: 'verantwortlich', name: 'Verantwortlich' },
  { id: 'wofuer-wir-daten-brauchen', name: 'Wofür wir Daten brauchen' },
  { id: 'weitergabe', name: 'Weitergabe' },
  { id: 'wie-lange', name: 'Wie lange' },
  { id: 'fotos-und-filme', name: 'Fotos und Filme' },
  { id: 'deine-rechte', name: 'Deine Rechte' },
]
</script>

<template>
  <RechtlicheSeite
    titel="Datenschutz"
    :abschnitte="abschnitte"
  >
        <h2 id="verantwortlich">Verantwortlich</h2>
      <p class="text-[18px] leading-7">
        Für die Durchführung der Veranstaltung sind wir auf Ihre Daten angewiesen. Im Folgenden erhalten Sie
        Informationen über die Verwendung ihrer Daten durch uns.
      </p>
        <p class="font-medium">Die Datenverarbeitung erfolgt durch</p>
        <p>
          DLRG Landesverband Schleswig-Holstein e.V. <br />
          Berliner Straße 64 <br />
          24340 Eckernförde
        </p>
        <p class="font-medium">vertreten durch</p>
        <p>
          Präsident Jochen Möller | Vizepräsident/in: André Tschirner, Felix Heymann, Jan Meyer, TL Ausbildung: Henryk
          Hoppe, TL Einsatz: Hauke von Essen, TL Medizin: Dr. Dirk Holtkamp, Landesjugendvorsitzender: Tom Matzen.
        </p>
        <h2 id="wofuer-wir-daten-brauchen">Wofür wir Daten brauchen</h2>
        <p>
          Wir verarbeiten Ihre personenbezogenen Daten zum Zwecke der ordnungsgemäßen Planung, Durchführung und
          Abrechnung der ausgeschriebenen Veranstaltung. Alle angegeben personenbezogenen Daten werden hierfür zur
          Erfüllung des durch die Anmeldung entstehenden Vertragsverhältnisses zwischen Ihnen und uns benötigt. Eine
          Anmeldung und Teilnahme an den Veranstaltungen kann ohne die Verarbeitung Ihrer personenbezogenen Daten nicht
          erfolgen. Rechtsgrundlage der Verarbeitung ist Art. 6 Abs. 1 Buchstabe b. der Verordnung des Europäischen
          Parlaments und des Rates zum Schutz natürlicher Personen bei der Verarbeitung personenbezogener Daten, zum
          freien Datenverkehr und zur Aufhebung der Richtlinie 95/46/EG (Datenschutzgrund-Verordnung (DS-GVO)).
        </p>
        <h2 id="weitergabe">Weitergabe</h2>
        <p>
          Wir geben Ihre Daten grundsätzlich nicht an Dritte im Sinne von Art. 4 Nr. 10 DS-GVO weiter. Bei manchen
          Veranstaltungen können Sie angeben, ob wir Daten zur Bildung von Fahrgemeinschaften weitergeben dürfen. In
          diesem Fall geben wir Ihren Namen, die Anschrift, E-Mail-Adresse und angegebene Telefonnummern an die anderen
          Teilnehmer heraus.
        </p>
        <p>
          Bei Veranstaltungen mit Übernachtung werden Ihre Daten erforderlichenfalls dem Betreiber der Unterkunft zur
          Verfügung gestellt.
        </p>
        <p>
          Teilweise müssen wir Ihre Daten auch zu Abrechnungszwecken an andere Stellen (z.B. Gemeinde oder Sportbund)
          weitergeben. Für diesen Fall werden während der Veranstaltung erforderlichenfalls noch Teilnehmer-Listen
          ausgefüllt.
        </p>
        <h2 id="wie-lange">Wie lange</h2>
        <p>
          Die Daten von Nicht-Mitgliedern werden spätestens mit Ablauf des zehnten des auf die Erhebung folgenden Jahres
          gelöscht und ggf. erstellte Ausdrucke vernichtet. Die Daten von Mitgliedern werden über diesen Zeitraum hinaus
          gespeichert, wenn Sie den Erwerb einer Qualifikation nachweisen.
        </p>
        <h2 id="fotos-und-filme">Fotos und Filme</h2>
        <p>
          Wir weisen darauf hin, dass während der Veranstaltung von Ihnen Foto- und Filmaufnahmen angefertigt werden
          können. Diese Aufnahmen dienen der Darstellung der Veranstaltung in den Medien. Ihre Veröffentlichung bedarf
          daher im Regelfall keiner zusätzlichen Einwilligung der fotografierten Personen. Die Fotografen tragen darüber
          hinaus dafür Sorge, dass die Persönlichkeitsrechte der fotografierten Person gewahrt bleiben. Weder von dem
          Fotografen noch von den auf dem Foto dargestellten Personen können Honoraransprüche oder Ansprüche auf
          Namensnennung bei der Veröffentlichung erhoben werden.
        </p>
        <p>
          Der DLRG Landesverband Schleswig-Holstein e.V. behält sich vor, während der Veranstaltung angefertigte Bilder
          und Filmaufnahmen für verbandsinterne Zwecke weiter zu verwenden. Für darüber hinausgehende Anwendungen,
          insbesondere kommerzieller Art, wird die DLRG Landesverband Schleswig-Holstein e.V. sich im Einzelfall mit der
          jeweils fotografierten Person in Verbindung setzen, sofern dies im Rahmen der §22 und § 23 KunstUrhG notwendig
          ist.
        </p>
        <h2 id="deine-rechte">Deine Rechte</h2>
        <p>
          Sie haben ein Recht auf Auskunft über Sie betreffende Daten, die durch uns verarbeitet werden (Art. 15
          DS-GVO). Sofern Daten unrichtig sind, haben Sie einen Anspruch auf Berichtigung dieser Daten (Art. 16 DS-GVO).
          Außerdem haben Sie gemäß Art. 17 DS-GVO das Recht eine Löschung ihrer personenbezogenen Daten zu verlangen.
          Sollte diese Löschung auf Grund gesetzlicher Pflichten, z.B. von Aufbewahrungspflichten, nicht möglich sein,
          werden wir Ihre personenbezogenen Daten von der Verarbeitung einschränken (Art. 18 DS-GVO).
        </p>
        <p>
          Gerne beantworten wir Ihre Fragen zur Verarbeitung ihrer Daten. Zudem haben Sie die Möglichkeit, sich bei der
          zuständigen Datenschutz-Aufsichtsbehörde zu beschweren.
        </p>
        <p>
          Die Bereitstellung der personenbezogenen Daten ist für die Teilnahme an der Veranstaltung erforderlich. Eine
          Teilnahme ohne die Bereitstellung der Daten ist nicht möglich.
        </p>
  </RechtlicheSeite>
</template>
