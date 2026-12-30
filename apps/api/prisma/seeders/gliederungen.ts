import { PrismaClient } from '@prisma/client'
import logActivity from '../../src/util/activity.js'

import type { Seeder } from './index.js'

type Gliederung = {
  domain?: string
  edv: string
  name: string
}

export const gliederungen: Gliederung[] = [
  {
    edv: '1600000',
    name: 'DLRG Bundesverband',
  },
  {
    edv: '0100000',
    name: 'Landesverband Baden e.V.',
  },
  {
    edv: '0101000',
    name: 'Bezirk Bodensee-Konstanz e.V.',
  },
  {
    edv: '0101001',
    name: 'Gruppe Allensbach e.V.',
  },
  {
    edv: '0101002',
    name: 'Ortsgruppe Bodman e.V.',
  },
  {
    edv: '0101003',
    name: 'Ortsgruppe Gottmadingen',
  },
  {
    edv: '0101004',
    name: 'Ortsgruppe Hilzingen',
  },
  {
    edv: '0101005',
    name: 'Gruppe Engen e.V.',
  },
  {
    edv: '0101007',
    name: 'Ortsgruppe Konstanz e.V.',
  },
  {
    edv: '0101009',
    name: 'Ortsgruppe Öhningen e.V.',
  },
  {
    edv: '0101010',
    name: 'Gruppe Gailingen e.V.',
  },
  {
    edv: '0101011',
    name: 'Ortsgruppe Radolfzell e.V.',
  },
  {
    edv: '0101012',
    name: 'Ortsgruppe Reichenau e.V.',
  },
  {
    edv: '0101013',
    name: 'Ortsgruppe Singen e.V.',
  },
  {
    edv: '0101016',
    name: 'Gruppe Moos e.V.',
  },
  {
    edv: '0101019',
    name: 'Ortsgruppe Hohenfels e.V.',
  },
  {
    edv: '0101021',
    name: 'Ortsgruppe Rielasingen e.V.',
  },
  {
    edv: '0101015',
    name: 'Ortsgruppe Steißlingen e.V.',
  },
  {
    edv: '0101020',
    name: 'Ortsgruppe Gaienhofen',
  },
  {
    edv: '0102000',
    name: 'Bezirk Breisgau e.V.',
  },
  {
    edv: '0102001',
    name: 'Ortsgruppe Bonndorf e.V.',
  },
  {
    edv: '0102002',
    name: 'Ortsgruppe Bötzingen e.V.',
  },
  {
    edv: '0102003',
    name: 'Ortsgruppe Breisach e.V.',
  },
  {
    edv: '0102004',
    name: 'Ortsgruppe Emmendingen e.V.',
  },
  {
    edv: '0102005',
    name: 'Ortsgruppe Freiburg e.V.',
  },
  {
    edv: '0102007',
    name: 'Ortsgruppe Herbolzheim e.V.',
  },
  {
    edv: '0102008',
    name: 'Ortsgruppe Hochdorf e.V.',
  },
  {
    edv: '0102009',
    name: 'Ortsgruppe Kollnau e.V.',
  },
  {
    edv: '0102010',
    name: 'Ortsgruppe Köndringen e.V.',
  },
  {
    edv: '0102011',
    name: 'Ortsgruppe Müllheim-Neuenburg e.V.',
  },
  {
    edv: '0102012',
    name: 'Ortsgruppe Nimburg-Teningen e.V.',
  },
  {
    edv: '0102013',
    name: 'Ortsgruppe Waldkirch e.V.',
  },
  {
    edv: '0102014',
    name: 'Ortsgruppe Ihringen e.V.',
  },
  {
    edv: '0102015',
    name: 'Ortsgruppe Denzlingen-Vörstetten e.V.',
  },
  {
    edv: '0102016',
    name: 'Ortsgruppe Oberprechtal e.V.',
  },
  {
    edv: '0102017',
    name: 'Ortsgruppe Simonswald e.V.',
  },
  {
    edv: '0102018',
    name: 'Ortsgruppe Hexental e.V.',
  },
  {
    edv: '0102019',
    name: 'Ortsgruppe Bad Krozingen e.V.',
  },
  {
    edv: '0102020',
    name: 'Ortsgruppe St. Peter e.V.',
  },
  {
    edv: '0102022',
    name: 'Ortsgruppe Freiamt e.V.',
  },
  {
    edv: '0102025',
    name: 'Ortsgruppe Titisee-Neustadt e.V.',
  },
  {
    edv: '0102026',
    name: 'Ortsgruppe Schönwald e.V.',
  },
  {
    edv: '0102028',
    name: 'Ortsgruppe Elzach e.V.',
  },
  {
    edv: '0103000',
    name: 'Bezirk Schwarzwald-Baar e.V.',
  },
  {
    edv: '0103001',
    name: 'Ortsgruppe Bad Dürrheim e.V.',
  },
  {
    edv: '0103002',
    name: 'Ortsgruppe Blumberg e.V.',
  },
  {
    edv: '0103003',
    name: 'Ortsgruppe Furtwangen e.V.',
  },
  {
    edv: '0103004',
    name: 'Ortsgruppe Löffingen e.V.',
  },
  {
    edv: '0103005',
    name: 'Ortsgruppe Vöhrenbach e.V.',
  },
  {
    edv: '0103006',
    name: 'Ortsgruppe Baar e.V.',
  },
  {
    edv: '0103007',
    name: 'Ortsgruppe Hubertshofen e.V.',
  },
  {
    edv: '0103008',
    name: 'Ortsverein St. Georgen e.V.',
  },
  {
    edv: '0103010',
    name: 'Ortsgruppe Villingen-Schwenningen e.V.',
  },
  {
    edv: '0104000',
    name: 'Bezirk Frankenland e.V.',
  },
  {
    edv: '0104001',
    name: 'Ortsgruppe Adelsheim e.V.',
  },
  {
    edv: '0104002',
    name: 'Ortsgruppe Aglasterhausen e.V.',
  },
  {
    edv: '0104003',
    name: 'Ortsgruppe Boxberg e.V.',
  },
  {
    edv: '0104004',
    name: 'Ortsgruppe Boxtal e.V.',
  },
  {
    edv: '0104005',
    name: 'Ortsgruppe Buchen e.V.',
  },
  {
    edv: '0104007',
    name: 'Ortsgruppe Dittigheim e.V.',
  },
  {
    edv: '0104008',
    name: 'Gruppe Freudenberg e.V.',
  },
  {
    edv: '0104011',
    name: 'Ortsgruppe Großrinderfeld e.V.',
  },
  {
    edv: '0104012',
    name: 'Ortsgruppe Hettingen e.V.',
  },
  {
    edv: '0104014',
    name: 'Ortsgruppe Hardheim e.V.',
  },
  {
    edv: '0104015',
    name: 'Ortsgruppe Höpfingen e.V.',
  },
  {
    edv: '0104016',
    name: 'Ortsgruppe Impfingen e.V.',
  },
  {
    edv: '0104017',
    name: 'Ortsgruppe Königheim e.V.',
  },
  {
    edv: '0104018',
    name: 'Ortsgruppe Königshofen e.V.',
  },
  {
    edv: '0104019',
    name: 'Ortsgruppe Külsheim e.V.',
  },
  {
    edv: '0104021',
    name: 'Ortsgruppe Mosbach e.V.',
  },
  {
    edv: '0104022',
    name: 'Ortsgruppe Neudenau e.V.',
  },
  {
    edv: '0104024',
    name: 'Ortsgruppe Schweigern e.V.',
  },
  {
    edv: '0104025',
    name: 'Ortsgruppe Tauberbischofsheim e.V.',
  },
  {
    edv: '0104026',
    name: 'Ortsgruppe Schefflenz e.V.',
  },
  {
    edv: '0104027',
    name: 'Ortsgruppe Urphar e.V.',
  },
  {
    edv: '0104028',
    name: 'Ortsgruppe Waldhausen e.V.',
  },
  {
    edv: '0104045',
    name: 'Ortsgruppe Walldürn e.V.',
  },
  {
    edv: '0104033',
    name: 'Ortsgruppe Werbach e.V.',
  },
  {
    edv: '0104034',
    name: 'Ortsgruppe Wertheim e.V.',
  },
  {
    edv: '0104037',
    name: 'Bundeswehr Gruppe Bad Mergentheim e.V.',
  },
  {
    edv: '0104040',
    name: 'Ortsgruppe Limbach e.V.',
  },
  {
    edv: '0104041',
    name: 'Ortsgruppe Osterburken e.V.',
  },
  {
    edv: '0104043',
    name: 'Ortsgruppe Wenkheim e.V.',
  },
  {
    edv: '0104044',
    name: 'Ortsgruppe Waldbrunn e.V.',
  },
  {
    edv: '0105000',
    name: 'Bezirk Rhein-Neckar e.V.',
  },
  {
    edv: '0105001',
    name: 'Ortsgruppe Bammental e.V.',
  },
  {
    edv: '0105002',
    name: 'Ortsgruppe Eberbach e.V.',
  },
  {
    edv: '0105003',
    name: 'Ortsgruppe Eppingen e.V.',
  },
  {
    edv: '0105004',
    name: 'Stadtgruppe Heidelberg e.V.',
  },
  {
    edv: '0105006',
    name: 'Gruppe Neckargemünd e.V.',
  },
  {
    edv: '0105007',
    name: 'Ortsgruppe Rot e.V.',
  },
  {
    edv: '0105008',
    name: 'Ortsgruppe Sandhausen e.V.',
  },
  {
    edv: '0105009',
    name: 'Ortsgruppe Sinsheim e.V.',
  },
  {
    edv: '0105011',
    name: 'Ortsgruppe Schwetzingen e.V.',
  },
  {
    edv: '0105012',
    name: 'Ortsgruppe St. Leon e.V.',
  },
  {
    edv: '0105013',
    name: 'Ortsgruppe Walldorf e.V.',
  },
  {
    edv: '0105014',
    name: 'Ortsgruppe Dossenheim e.V.',
  },
  {
    edv: '0105015',
    name: 'Ortsgruppe Mauer e.V.',
  },
  {
    edv: '0105018',
    name: 'Gruppe Leimen e.V.',
  },
  {
    edv: '0105020',
    name: 'Ortsgruppe Waibstadt e.V.',
  },
  {
    edv: '0105024',
    name: 'Ortsgruppe Ilvesheim e.V.',
  },
  {
    edv: '0105025',
    name: 'Ortsgruppe Ketsch e.V.',
  },
  {
    edv: '0105026',
    name: 'Ortsgruppe Ladenburg e.V.',
  },
  {
    edv: '0105027',
    name: 'Ortsgruppe Weinheim e.V.',
  },
  {
    edv: '0105028',
    name: 'Ortsgruppe Hemsbach e.V.',
  },
  {
    edv: '0105023',
    name: 'Ortsgruppe Heddesheim e.V.',
  },
  {
    edv: '0106000',
    name: 'Bezirk Hochrhein e.V.',
  },
  {
    edv: '0106001',
    name: 'Ortsgruppe Klettgau e.V.',
  },
  {
    edv: '0106003',
    name: 'Ortsgruppe Laufenburg e.V.',
  },
  {
    edv: '0106005',
    name: 'Ortsgruppe Rheinfelden e.V.',
  },
  {
    edv: '0106006',
    name: 'Ortsgruppe Bad Säckingen e.V.',
  },
  {
    edv: '0106007',
    name: 'Ortsgruppe Waldshut-Tiengen e.V.',
  },
  {
    edv: '0106010',
    name: 'Ortsgruppe St. Blasien e.V.',
  },
  {
    edv: '0106011',
    name: 'Ortsgruppe Lauchringen e.V.',
  },
  {
    edv: '0106012',
    name: 'Ortsgruppe Schlüchttal e.V.',
  },
  {
    edv: '0106014',
    name: 'Ortsgruppe Reckingen e.V.',
  },
  {
    edv: '0107000',
    name: 'Bezirk Karlsruhe e.V.',
  },
  {
    edv: '0107001',
    name: 'Stadtgruppe Karlsruhe e.V.',
  },
  {
    edv: '0107002',
    name: 'Ortsgruppe Bretten e.V.',
  },
  {
    edv: '0107003',
    name: 'Ortsgruppe Bruchsal e.V.',
  },
  {
    edv: '0107004',
    name: 'Ortsgruppe Ettlingen e.V.',
  },
  {
    edv: '0107006',
    name: 'Ortsgruppe Durlach e.V.',
  },
  {
    edv: '0107007',
    name: 'Ortsgruppe Karlsbad e.V.',
  },
  {
    edv: '0107008',
    name: 'Ortsgruppe Malsch e.V.',
  },
  {
    edv: '0107009',
    name: 'Ortsgruppe Südhardt e.V.',
  },
  {
    edv: '0107010',
    name: 'Ortsgruppe Neureut e.V.',
  },
  {
    edv: '0107011',
    name: 'Ortsgruppe Waldbronn e.V.',
  },
  {
    edv: '0107012',
    name: 'Ortsgruppe Weingarten e.V.',
  },
  {
    edv: '0107013',
    name: 'Ortsgruppe Blankenloch  e.V.',
  },
  {
    edv: '0107014',
    name: 'Ortsgruppe Nordhardt e.V.',
  },
  {
    edv: '0107015',
    name: 'Gruppe Spöck e.V.',
  },
  {
    edv: '0107016',
    name: 'Ortsgruppe Waghäusel e.V.',
  },
  {
    edv: '0107018',
    name: 'Ortsgruppe Oberhausen-Rheinhausen e.V.',
  },
  {
    edv: '0107019',
    name: 'Ortsgruppe Philippsburg e.V.',
  },
  {
    edv: '0107020',
    name: 'Ortsgruppe Ubstadt-Weiher e.V.',
  },
  {
    edv: '0107021',
    name: 'Ortsgruppe Dettenheim e.V.',
  },
  {
    edv: '0107022',
    name: 'Ortsgruppe Forst e.V.',
  },
  {
    edv: '0107023',
    name: 'Ortsgruppe Östringen e.V.',
  },
  {
    edv: '0107024',
    name: 'Ortsgruppe Bad Schönborn e.V.',
  },
  {
    edv: '0109000',
    name: 'Bezirk Markgräflerland e.V.',
  },
  {
    edv: '0109001',
    name: 'Ortsgruppe Grenzach-Wyhlen e.V.',
  },
  {
    edv: '0109002',
    name: 'Ortsgruppe Kandern e.V.',
  },
  {
    edv: '0109003',
    name: 'Ortsgruppe Lörrach e.V.',
  },
  {
    edv: '0109005',
    name: 'Ortsgruppe Schopfheim e.V.',
  },
  {
    edv: '0109006',
    name: 'Ortsgruppe Steinen e.V.',
  },
  {
    edv: '0109008',
    name: 'Ortsgruppe Wehr e.V.',
  },
  {
    edv: '0109009',
    name: 'Ortsgruppe Weil am Rhein e.V.',
  },
  {
    edv: '0109010',
    name: 'Ortsgruppe Zell im Wiesental e.V.',
  },
  {
    edv: '0110000',
    name: 'Bezirk Mittelbaden e.V.',
  },
  {
    edv: '0110002',
    name: 'Ortsgruppe Baden-Baden e.V.',
  },
  {
    edv: '0110003',
    name: 'Ortsgruppe Bühl-Bühlertal e.V.',
  },
  {
    edv: '0110005',
    name: 'Ortsgruppe Gaggenau e.V.',
  },
  {
    edv: '0110006',
    name: 'Ortsgruppe Gernsbach e.V.',
  },
  {
    edv: '0110007',
    name: 'Ortsgruppe Rastatt e.V.',
  },
  {
    edv: '0110010',
    name: 'Ortsgruppe Weisenbach-Reichent.',
  },
  {
    edv: '0112000',
    name: 'Bezirk Enz e.V.',
  },
  {
    edv: '0112001',
    name: 'Ortsgruppe Birkenfeld e.V.',
  },
  {
    edv: '0112002',
    name: 'Ortsgruppe Ispringen e.V.',
  },
  {
    edv: '0112003',
    name: 'Ortsgruppe Kämpfelbach e.V.',
  },
  {
    edv: '0112004',
    name: 'Ortsgruppe Maulbronn e.V.',
  },
  {
    edv: '0112005',
    name: 'Ortsgruppe Mühlacker e.V.',
  },
  {
    edv: '0112007',
    name: 'Ortsgruppe Niefern-Öschelbronn e.V.',
  },
  {
    edv: '0112008',
    name: 'Ortsgruppe Ötisheim e.V.',
  },
  {
    edv: '0112009',
    name: 'Stadtgruppe Pforzheim  e.V.',
  },
  {
    edv: '0112010',
    name: 'Ortsgruppe Remchingen e.V.',
  },
  {
    edv: '0112011',
    name: 'Ortsgruppe Mönsheim e.V.',
  },
  {
    edv: '0112012',
    name: 'Ortsgruppe Schellbronn e.V.',
  },
  {
    edv: '0114000',
    name: 'Bezirk Mannheim e.V.',
  },
  {
    edv: '0115000',
    name: 'Bezirk Rhein-Kinzig e.V.',
  },
  {
    edv: '0115003',
    name: 'Ortsgruppe Kehl e.V.',
  },
  {
    edv: '0115004',
    name: 'Ortsgruppe Lahr e.V.',
  },
  {
    edv: '0115006',
    name: 'Ortsgruppe Offenburg e.V.',
  },
  {
    edv: '0115007',
    name: 'Ortsgruppe Renchen e.V.',
  },
  {
    edv: '0115008',
    name: 'Ortsgruppe Friesenheim-Schuttern',
  },
  {
    edv: '0115009',
    name: 'Ortsgruppe Schutterwald e.V.',
  },
  {
    edv: '0115010',
    name: 'Ortsgruppe Haslach e.V.',
  },
  {
    edv: '0115011',
    name: 'Ortsgruppe Achern e.V.',
  },
  {
    edv: '0115013',
    name: 'Ortsgruppe Ottenhöfen e.V.',
  },
  {
    edv: '0115014',
    name: 'Ortsgruppe Biberach e.V.',
  },
  {
    edv: '0115017',
    name: 'Ortsgruppe Steinach e.V.',
  },
  {
    edv: '0115018',
    name: 'Ortsgruppe Schwanau e.V.',
  },
  {
    edv: '0115019',
    name: 'Ortsgruppe Kappelrodeck e.V.',
  },
  {
    edv: '0115001',
    name: 'Ortsgruppe Gengenbach e.V.',
  },
  {
    edv: '0100099',
    name: 'Bezirk Rulantica',
  },
  {
    edv: '0200000',
    name: 'Landesverband Bayern e.V.',
  },
  {
    edv: '0201000',
    name: 'Bezirk Oberfranken e.V.',
  },
  {
    edv: '0201001',
    name: 'Ortsverband Burgkunstadt e.V.',
  },
  {
    edv: '0201002',
    name: 'Ortsverband Selb e.V.',
  },
  {
    edv: '0201004',
    name: 'Ortsverband Lichtenfels e.V.',
  },
  {
    edv: '0201005',
    name: 'Ortsverband Helmbrechts e.V.',
  },
  {
    edv: '0201006',
    name: 'Ortsverband Weissenstadt e.V.',
  },
  {
    edv: '0201007',
    name: 'Ortsverband Kulmbach e.V.',
  },
  {
    edv: '0201008',
    name: 'Kreisverband Wunsiedel e.V.',
  },
  {
    edv: '0201009',
    name: 'Ortsverband Münchberg e.V.',
  },
  {
    edv: '0201010',
    name: 'Kreisverband Kronach e.V.',
  },
  {
    edv: '0201011',
    name: 'Ortsverband Wirsberg e.V.',
  },
  {
    edv: '0201012',
    name: 'Ortsverband Ludwigsstadt e.V.',
  },
  {
    edv: '0201013',
    name: 'Ortsverband Zell e.V.',
  },
  {
    edv: '0201014',
    name: 'Ortsverband Küps e.V.',
  },
  {
    edv: '0201015',
    name: 'Ortsverband Forchheim e.V.',
  },
  {
    edv: '0201016',
    name: 'Ortsverband Bamberg-Gaustadt e.V.',
  },
  {
    edv: '0201017',
    name: 'Ortsverband Pottenstein e.V.',
  },
  {
    edv: '0201018',
    name: 'Ortsverband Bad Steben-Lichtenberg e.V.',
  },
  {
    edv: '0201019',
    name: 'Ortsverband Hof e.V.',
  },
  {
    edv: '0201020',
    name: 'Ortsverband Bad Staffelstein e.V.',
  },
  {
    edv: '0201022',
    name: 'Ortsverband Burgebrach e.V.',
  },
  {
    edv: '0201023',
    name: 'Ortsverband Hirschaid e.V.',
  },
  {
    edv: '0201024',
    name: 'Ortsverband Steinbach am Wald e.V.',
  },
  {
    edv: '0201025',
    name: 'Ortsverband Marktredwitz e.V.',
  },
  {
    edv: '0201200',
    name: 'Kreisverband Bayreuth e.V.',
  },
  {
    edv: '0201026',
    name: 'Ortsverband Oberkotzau e.V.',
  },
  {
    edv: '0201027',
    name: 'Ortsverband Steinwiesen e.V.',
  },
  {
    edv: '0202000',
    name: 'Bezirk Mittelfranken e.V.',
  },
  {
    edv: '0202001',
    name: 'Kreisverband Nürnberg-Roth-Schwabach e.V.',
  },
  {
    edv: '0202002',
    name: 'Ortsverband Ansbach e.V.',
  },
  {
    edv: '0202003',
    name: 'Ortsverband Bad Windsheim e.V.',
  },
  {
    edv: '0202004',
    name: 'Ortsverband Burgbernheim e.V.',
  },
  {
    edv: '0202005',
    name: 'Ortsverband Fürth e.V.',
  },
  {
    edv: '0202006',
    name: 'Ortsverband Zirndorf e.V.',
  },
  {
    edv: '0202007',
    name: 'Ortsverband Velden e.V.',
  },
  {
    edv: '0202008',
    name: 'Ortsverband Neustadt a.d. Aisch e.V.',
  },
  {
    edv: '0202009',
    name: 'Ortsverband Pleinfeld e.V.',
  },
  {
    edv: '0202010',
    name: 'Ortsverband Erlangen e.V.',
  },
  {
    edv: '0202011',
    name: 'Ortsverband Dechsendorf e.V.',
  },
  {
    edv: '0202012',
    name: 'Ortsverband Herzogenaurach e.V.',
  },
  {
    edv: '0202013',
    name: 'Ortsverband Markt Erlbach e.V.',
  },
  {
    edv: '0202016',
    name: 'Ortsverband Weissenburg e.V.',
  },
  {
    edv: '0202017',
    name: 'Ortsverband Dietenhofen e.V.',
  },
  {
    edv: '0202018',
    name: 'Ortsverband Scheinfeld e.V.',
  },
  {
    edv: '0202019',
    name: 'Ortsverband Wilhermsdorf e.V.',
  },
  {
    edv: '0202021',
    name: 'Kreisverband Altmühlfranken e.V.',
  },
  {
    edv: '0203000',
    name: 'Bezirk Unterfranken e.V.',
  },
  {
    edv: '0203001',
    name: 'Ortsverband Würzburg e.V.',
  },
  {
    edv: '0203003',
    name: 'Ortsverband BW Hammelburg e.V.',
  },
  {
    edv: '0203004',
    name: 'Ortsverband Bad Kissingen e.V.',
  },
  {
    edv: '0203005',
    name: 'Ortsverband Schweinfurt e.V.',
  },
  {
    edv: '0203007',
    name: 'Ortsverband Weibersbrunn',
  },
  {
    edv: '0203008',
    name: 'Ortsverband Werneck e.V.',
  },
  {
    edv: '0203010',
    name: 'Ortsverband Gochsheim e.V.',
  },
  {
    edv: '0203011',
    name: 'Ortsverband Ostheim-Fladungen e.V.',
  },
  {
    edv: '0203012',
    name: 'Ortsverband Gerbrunn e.V.',
  },
  {
    edv: '0203013',
    name: 'Ortsverein Schonungen e.V.',
  },
  {
    edv: '0203014',
    name: 'Ortsverband Ebern e.V.',
  },
  {
    edv: '0203015',
    name: 'Ortsverband Höchberg e.V.',
  },
  {
    edv: '0203016',
    name: 'Stützpunkt Süd Oerlenbach',
  },
  {
    edv: '0203017',
    name: 'Ortsverband Aschaffenburg e.V.',
  },
  {
    edv: '0203018',
    name: 'Ortsverband Mömlingen e.V.',
  },
  {
    edv: '0203019',
    name: 'Ortsverband Dettelbach e.V.',
  },
  {
    edv: '0204000',
    name: 'Bezirk Niederbayern e.V.',
  },
  {
    edv: '0204001',
    name: 'Ortsverband Abensberg e.V.',
  },
  {
    edv: '0204002',
    name: 'Ortsverband Buechlberg e.V.',
  },
  {
    edv: '0204003',
    name: 'Ortsverband Neustadt/Donau e.V.',
  },
  {
    edv: '0204005',
    name: 'Ortsverband Siegenburg e.V.',
  },
  {
    edv: '0204006',
    name: 'Ortsverband Weltenburg e.V.',
  },
  {
    edv: '0204007',
    name: 'Ortsverband Passau e.V.',
  },
  {
    edv: '0205000',
    name: 'Bezirk Oberpfalz e.V.',
  },
  {
    edv: '0205001',
    name: 'Ortsverband Regensburg e.V.',
  },
  {
    edv: '0205002',
    name: 'Ortsverband Amberg e.V.',
  },
  {
    edv: '0205003',
    name: 'Ortsverband Furth i.Wald e.V.',
  },
  {
    edv: '0205005',
    name: 'Ortsverband Rötz e.V.',
  },
  {
    edv: '0205006',
    name: 'Ortsverband Neumarkt/Oberpfalz e.V.',
  },
  {
    edv: '0205007',
    name: 'Ortsverband Blaibach e.V.',
  },
  {
    edv: '0205008',
    name: 'Ortsverband Weiden e.V.',
  },
  {
    edv: '0205009',
    name: 'Ortsverband Wörth-Hofdorf e.V.',
  },
  {
    edv: '0205010',
    name: 'Kreisverband Stiftland e.V.',
  },
  {
    edv: '0205011',
    name: 'Ortsverband Cham-Willmering',
  },
  {
    edv: '0206000',
    name: 'Bezirk Alpenland e.V.',
  },
  {
    edv: '0206002',
    name: 'Ortsverband Geretsried e.V.',
  },
  {
    edv: '0206003',
    name: 'Ortsverband Gmund am Tegernsee e.V.',
  },
  {
    edv: '0206004',
    name: 'Ortsverband Ruhpolding e.V.',
  },
  {
    edv: '0206005',
    name: 'Ortsverband Seeon-Truchtlaching e.V.',
  },
  {
    edv: '0206006',
    name: 'Ortsverband Pöcking-Starnberg e.V.',
  },
  {
    edv: '0206007',
    name: 'Ortsverband Tegernsee e.V.',
  },
  {
    edv: '0206008',
    name: 'Ortsverband Teisendorf e.V.',
  },
  {
    edv: '0206009',
    name: 'Ortsverband Traunstein-Siegsdorf e.V.',
  },
  {
    edv: '0206010',
    name: 'Ortsverband Schäftlarn-Wolfratshausen e.V.',
  },
  {
    edv: '0206011',
    name: 'Ortsverband Bad Aibling e.V.',
  },
  {
    edv: '0206013',
    name: 'Kreisverband Mühldorf e.V.',
  },
  {
    edv: '0208000',
    name: 'Bezirk Oberbayern e.V.',
  },
  {
    edv: '0208001',
    name: 'Ortsverband München-Mitte e.V.',
  },
  {
    edv: '0208002',
    name: 'Ortsverband München-Oberföhring e.V.',
  },
  {
    edv: '0208010',
    name: 'Ortsverband München-Tivoli e.V.',
  },
  {
    edv: '0208012',
    name: 'Ortsverband Haar e.V.',
  },
  {
    edv: '0208018',
    name: 'Ortsverband Wartenberg e.V.',
  },
  {
    edv: '0208020',
    name: 'Ortsverband München-Ost e.V.',
  },
  {
    edv: '0208022',
    name: 'Ortsverband Karlsfeld e.V.',
  },
  {
    edv: '0208023',
    name: 'Ortsverband Taufkirchen/Vils e.V.',
  },
  {
    edv: '0208024',
    name: 'Ortsverband Oberschleißheim e.V.',
  },
  {
    edv: '0208101',
    name: 'Ortsverband Erding e.V.',
  },
  {
    edv: '0208100',
    name: 'Kreisverband Erding e.V.',
  },
  {
    edv: '0208031',
    name: 'Kreisverband Ingolstadt e.V.',
  },
  {
    edv: '0209000',
    name: 'Bezirk Schwaben e.V.',
  },
  {
    edv: '0209001',
    name: 'Kreisverband Augsburg/Aichach-Friedberg e.V.',
  },
  {
    edv: '0209002',
    name: 'Ortsverband Nördlingen e.V.',
  },
  {
    edv: '0209003',
    name: 'Kreisverband Oberallgäu/Sonthofen e.V.',
  },
  {
    edv: '0209004',
    name: 'Kreisverband Memmingen/Unterallgäu e.V.',
  },
  {
    edv: '0209005',
    name: 'Kreisverband Kaufbeuren/Ostallgäu e.V.',
  },
  {
    edv: '0209008',
    name: 'Kreisverband Dillingen e.V.',
  },
  {
    edv: '0209009',
    name: 'Kreisverband Leipheim/Günzburg/Neu-Ulm e.V.',
  },
  {
    edv: '0209012',
    name: 'Ortsverband Mönchsdeggingen e.V.',
  },
  {
    edv: '0209014',
    name: 'Ortsverband Bad Wörishofen e.V.',
  },
  {
    edv: '0209015',
    name: 'Ortsverband Füssen e.V.',
  },
  {
    edv: '0200002',
    name: 'Bayernakademie',
  },
  {
    edv: '02000003',
    name: 'Schule LV Bayern',
  },
  {
    edv: '02000005',
    name: 'Gruppe Bäderbetriebe',
  },
  {
    edv: '0300000',
    name: 'Landesverband Berlin e.V.',
  },
  {
    edv: '0302000',
    name: 'Bezirk Friedrichshain-Kreuzberg',
  },
  {
    edv: '0303000',
    name: 'Bezirk Neukölln',
  },
  {
    edv: '0304000',
    name: 'Bezirk Reinickendorf',
  },
  {
    edv: '0305000',
    name: 'Bezirk Schöneberg',
  },
  {
    edv: '0306000',
    name: 'Bezirk Spandau',
  },
  {
    edv: '0308000',
    name: 'Bezirk Tempelhof',
  },
  {
    edv: '0309000',
    name: 'Bezirk Tiergarten',
  },
  {
    edv: '0310000',
    name: 'Bezirk Wedding/Prenzlauer Berg',
  },
  {
    edv: '0311000',
    name: 'Bezirk Charlottenburg-Wilmersdorf',
  },
  {
    edv: '0315000',
    name: 'Bezirk Treptow-Köpenick',
  },
  {
    edv: '0316000',
    name: 'Bezirk Lichtenberg',
  },
  {
    edv: '0317000',
    name: 'Bezirk Mitte',
  },
  {
    edv: '0318000',
    name: 'Bezirk Pankow',
  },
  {
    edv: '0319000',
    name: 'Bezirk Weissensee',
  },
  {
    edv: '0320000',
    name: 'Bezirk Steglitz-Zehlendorf',
  },
  {
    edv: '0500000',
    name: 'Landesverband Bremen e.V.',
  },
  {
    edv: '0501000',
    name: 'Bezirk Bremen-Stadt e.V.',
  },
  {
    edv: '0502000',
    name: 'Bezirk Bremen-Nord e.V.',
  },
  {
    edv: '0503000',
    name: 'Bezirk Bremerhaven e.V.',
  },
  {
    edv: '0600000',
    name: 'Landesverband Hamburg e.V.',
  },
  {
    edv: '0601000',
    name: 'Bezirk Alster e.V.',
  },
  {
    edv: '0601001',
    name: 'Ortsgruppe Hamburg Nord-Ost e.V.',
  },
  {
    edv: '0602000',
    name: 'Bezirk Altona e.V.',
  },
  {
    edv: '0603000',
    name: 'Bezirk Bergedorf e.V.',
  },
  {
    edv: '0604000',
    name: 'Bezirk Feuerwehr e.V.',
  },
  {
    edv: '0606000',
    name: 'Bezirk Harburg e.V.',
  },
  {
    edv: '0607000',
    name: 'Bezirk Wandsbek e.V.',
  },
  {
    edv: '0608000',
    name: 'Bezirk Oberelbe  e.V.',
  },
  {
    edv: '0700000',
    name: 'Landesverband Hessen e.V.',
  },
  {
    edv: '0701000',
    name: 'Bezirk Darmstadt-Dieburg e.V.',
  },
  {
    edv: '0701001',
    name: 'Stadtverband Darmstadt e.V.',
  },
  {
    edv: '0701003',
    name: 'Ortsgruppe Eberstadt e.V.',
  },
  {
    edv: '0701004',
    name: 'Ortsverband Griesheim e.V.',
  },
  {
    edv: '0701005',
    name: 'Ortsgruppe Pfungstadt e.V.',
  },
  {
    edv: '0701006',
    name: 'Ortsverband Rossdorf e.V.',
  },
  {
    edv: '0701008',
    name: 'Ortsgruppe Ober-Ramstadt e.V.',
  },
  {
    edv: '0701009',
    name: 'Ortsverband Babenhausen e.V.',
  },
  {
    edv: '0701010',
    name: 'Ortsgruppe Dieburg e.V.',
  },
  {
    edv: '0701011',
    name: 'Ortsgruppe Gross-Umstadt e.V.',
  },
  {
    edv: '0701012',
    name: 'Ortsgruppe Reinheim e.V.',
  },
  {
    edv: '0701014',
    name: 'Ortsgruppe Gräfenhausen e.V.',
  },
  {
    edv: '0701015',
    name: 'Ortsgruppe Seeheim-Jugenheim',
  },
  {
    edv: '0701016',
    name: 'Ortsgruppe Rödermark e.V.',
  },
  {
    edv: '0702000',
    name: 'Bezirk Dill e.V.',
  },
  {
    edv: '0702001',
    name: 'Ortsgruppe Aartalsee e.V.',
  },
  {
    edv: '0703000',
    name: 'Kreisverband Waldeck-Frankenberg e.V.',
  },
  {
    edv: '0703001',
    name: 'Ortsgruppe Gemünden',
  },
  {
    edv: '0703002',
    name: 'Stadtverband Waldeck-Edersee e.V.',
  },
  {
    edv: '0703003',
    name: 'Ortsgruppe Bad Arolsen',
  },
  {
    edv: '0703004',
    name: 'Ortsgruppe Vöhl-Fürstental',
  },
  {
    edv: '0703005',
    name: 'Ortsgruppe Korbach',
  },
  {
    edv: '0703010',
    name: 'Ortsgruppe Diemelstadt',
  },
  {
    edv: '0703013',
    name: 'Ortsverband Volkmarsen u. Ehringen',
  },
  {
    edv: '0704000',
    name: 'Bezirk Frankfurt am Main e.V.',
  },
  {
    edv: '0704001',
    name: 'Ortsgruppe Frankfurt-Mitte',
  },
  {
    edv: '0704002',
    name: 'Ortsgruppe Nord-West e.V.',
  },
  {
    edv: '0704003',
    name: 'Ortsgruppe Schwalbach-Bad Soden e.V.',
  },
  {
    edv: '0704004',
    name: 'Ortsgruppe Frankfurt-Höchst e.V.',
  },
  {
    edv: '0704005',
    name: 'Ortsgruppe Fechenheim',
  },
  {
    edv: '0704006',
    name: 'Ortsgruppe Frankfurt-Bornheim',
  },
  {
    edv: '0704007',
    name: 'Ortsgruppe Bergen-Enkheim',
  },
  {
    edv: '0704008',
    name: 'Ortsgruppe Nieder-Eschbach e.V.',
  },
  {
    edv: '0704009',
    name: 'Ortsgruppe Eschborn e.V.',
  },
  {
    edv: '0704010',
    name: 'Ortsgruppe Sachsenhausen',
  },
  {
    edv: '0704011',
    name: 'Ortsgruppe Sindlingen e.V.',
  },
  {
    edv: '0705000',
    name: 'Bezirk Osthessen/Fulda e.V.',
  },
  {
    edv: '0705001',
    name: 'Ortsgruppe Stadt Fulda e.V.',
  },
  {
    edv: '0705002',
    name: 'Ortsgruppe Petersberg / Biebertal e.V.',
  },
  {
    edv: '0705003',
    name: 'Ortsverband Hünfeld e.V.',
  },
  {
    edv: '0705007',
    name: 'Ortsgruppe Gersfeld',
  },
  {
    edv: '0705010',
    name: 'Ortsverband Lauterbach',
  },
  {
    edv: '0705011',
    name: 'Ortsgruppe Neuhof e.V.',
  },
  {
    edv: '0706000',
    name: 'Kreisverband Fulda-Weser e.V.',
  },
  {
    edv: '0706001',
    name: 'Stadtverband Kassel e.V.',
  },
  {
    edv: '0706003',
    name: 'Ortsverband Vellmar e.V.',
  },
  {
    edv: '0706004',
    name: 'Ortsverband Lohfelden-Fuldabrück e.V.',
  },
  {
    edv: '0706005',
    name: 'Ortsgruppe Niestetal e.V.',
  },
  {
    edv: '0706006',
    name: 'Ortsgruppe Kaufungen',
  },
  {
    edv: '0706007',
    name: 'Ortsgruppe Baunatal e.V.',
  },
  {
    edv: '0706008',
    name: 'Ortsgruppe Helsa',
  },
  {
    edv: '0706009',
    name: 'Ortsgruppe Söhrewald e.V.',
  },
  {
    edv: '0706010',
    name: 'Ortsgruppe Zierenberg e.V.',
  },
  {
    edv: '0706011',
    name: 'Ortsgruppe Habichtswald e.V.',
  },
  {
    edv: '0706012',
    name: 'Ortsverband Hofgeismar e.V.',
  },
  {
    edv: '0706013',
    name: 'Ortsverband Breuna e.V.',
  },
  {
    edv: '0706015',
    name: 'Ortsgruppe Calden',
  },
  {
    edv: '0706022',
    name: 'Ortsverband Fuldatal e.V.',
  },
  {
    edv: '0706024',
    name: 'Ortsgruppe Immenhausen e.V.',
  },
  {
    edv: '0706026',
    name: 'Ortsgruppe Grebenstein e.V.',
  },
  {
    edv: '0706028',
    name: 'Ortsgruppe Oberweser e.V.',
  },
  {
    edv: '0706030',
    name: 'Ortsgruppe Reinhardshagen e.V.',
  },
  {
    edv: '0708000',
    name: 'Bezirk Main-Kinzig e.V.',
  },
  {
    edv: '0708001',
    name: 'Ortsgruppe Großkrotzenburg e.V.',
  },
  {
    edv: '0708002',
    name: 'Ortsgruppe Bruchköbel e.V.',
  },
  {
    edv: '0708003',
    name: 'Ortsgruppe Grossauheim e.V.',
  },
  {
    edv: '0708004',
    name: 'Ortsgruppe Hanau e.V.',
  },
  {
    edv: '0708005',
    name: 'Ortsgruppe Langenselbold e.V.',
  },
  {
    edv: '0708006',
    name: 'Ortsgruppe Freigericht e.V.',
  },
  {
    edv: '0708007',
    name: 'Ortsgruppe Maintal e.V.',
  },
  {
    edv: '0708008',
    name: 'Ortsgruppe Nidderau e.V.',
  },
  {
    edv: '0708010',
    name: 'Ortsgruppe Erlensee e.V.',
  },
  {
    edv: '0708011',
    name: 'Ortsgruppe Ronneburg e.V.',
  },
  {
    edv: '0708012',
    name: 'Ortsgruppe Bad Orb e.V.',
  },
  {
    edv: '0708013',
    name: 'Ortsgruppe Bad Soden-Salmünster e.V.',
  },
  {
    edv: '0708014',
    name: 'Ortsgruppe Bieber e.V.',
  },
  {
    edv: '0708015',
    name: 'Ortsgruppe Gelnhausen e.V.',
  },
  {
    edv: '0708016',
    name: 'Ortsgruppe Schlüchtern e.V.',
  },
  {
    edv: '0708018',
    name: 'Ortsgruppe Sterbfritz e.V.',
  },
  {
    edv: '0708019',
    name: 'Ortsgruppe Wächtersbach',
  },
  {
    edv: '0709000',
    name: 'Kreisverband Bad Hersfeld-Rotenburg e.V.',
  },
  {
    edv: '0709001',
    name: 'Ortsverband Bad Hersfeld e.V.',
  },
  {
    edv: '0709002',
    name: 'Ortsverband Bebra e.V.',
  },
  {
    edv: '0709003',
    name: 'Ortsgruppe Schenklengsfeld',
  },
  {
    edv: '0709004',
    name: 'Ortsgruppe Eiterfeld',
  },
  {
    edv: '0709007',
    name: 'Ortsgruppe Heringen e.V.',
  },
  {
    edv: '0709012',
    name: 'Ortsgruppe Wildeck e.V.',
  },
  {
    edv: '0709015',
    name: 'Ortsgruppe Rotenburg/Fulda e.V.',
  },
  {
    edv: '0709021',
    name: 'Ortsgruppe Kirchheim',
  },
  {
    edv: '0710000',
    name: 'Kreisverband Gross-Gerau e.V.',
  },
  {
    edv: '0710001',
    name: 'Ortsgruppe Leeheim e.V.',
  },
  {
    edv: '0710002',
    name: 'Ortsgruppe Gernsheim e.V.',
  },
  {
    edv: '0710004',
    name: 'Ortsgruppe Stockstadt e.V.',
  },
  {
    edv: '0710006',
    name: 'Ortsgruppe Gross-Gerau e.V.',
  },
  {
    edv: '0710007',
    name: 'Ortsgruppe Nauheim/Trebur e.V.',
  },
  {
    edv: '0711000',
    name: 'Bezirk Kelsterbach e.V.',
  },
  {
    edv: '0712000',
    name: 'Kreisverband Limburg-Weilburg e.V.',
  },
  {
    edv: '0712001',
    name: 'Ortsgruppe Bad Camberg e.V.',
  },
  {
    edv: '0712002',
    name: 'Ortsgruppe Kirberg e.V.',
  },
  {
    edv: '0712003',
    name: 'Ortsgruppe Elz e.V.',
  },
  {
    edv: '0712004',
    name: 'Ortsgruppe Brechen-Runkel-Villmar e.V.',
  },
  {
    edv: '0712005',
    name: 'Ortsgruppe Dornburg e.V.',
  },
  {
    edv: '0712006',
    name: 'Ortsgruppe Wolfenhausen e.V.',
  },
  {
    edv: '0712007',
    name: 'Ortsgruppe Selters e.V.',
  },
  {
    edv: '0712008',
    name: 'Kreisgruppe Weilburg-Oberlahn e.V.',
  },
  {
    edv: '0712009',
    name: 'Ortsgruppe Weilmünster e.V.',
  },
  {
    edv: '0712010',
    name: 'Ortsgruppe Hadamar e.V.',
  },
  {
    edv: '0712099',
    name: 'Stützpunkt Limburg',
  },
  {
    edv: '0713000',
    name: 'Bezirk Main e.V.',
  },
  {
    edv: '0713001',
    name: 'Ortsgruppe Bad Homburg e.V.',
  },
  {
    edv: '0713002',
    name: 'Ortsgruppe Bad Vilbel e.V.',
  },
  {
    edv: '0713003',
    name: 'Ortsverband Friedrichsdorf/Ts. e.V.',
  },
  {
    edv: '0713004',
    name: 'Ortsgruppe Hofheim e.V.',
  },
  {
    edv: '0713005',
    name: 'Ortsgruppe Kelkheim e.V.',
  },
  {
    edv: '0713006',
    name: 'Ortsgruppe Kriftel e.V.',
  },
  {
    edv: '0713007',
    name: 'Ortsgruppe Königstein/Taunus e.V.',
  },
  {
    edv: '0713008',
    name: 'Ortsgruppe Kronberg/Ts. e.V.',
  },
  {
    edv: '0713010',
    name: 'Ortsgruppe Oberursel e.V.',
  },
  {
    edv: '0713011',
    name: 'Ortsgruppe Schlossborn e.V.',
  },
  {
    edv: '0713014',
    name: 'Ortsgruppe Hochheim e.V.',
  },
  {
    edv: '0713100',
    name: 'Ortsgruppe Usinger Land e.V.',
  },
  {
    edv: '0713015',
    name: 'Ortsverband Kelkheim-Münster e.V.',
  },
  {
    edv: '0714000',
    name: 'Bezirk Marburg-Biedenkopf e.V.',
  },
  {
    edv: '0714001',
    name: 'Ortsgruppe Marburg e.V.',
  },
  {
    edv: '0714002',
    name: 'Ortsgruppe Kirchhain e.V.',
  },
  {
    edv: '0714003',
    name: 'Ortsgruppe Stadtallendorf e.V.',
  },
  {
    edv: '0714004',
    name: 'Ortsgruppe Neustadt/Hessen e.V.',
  },
  {
    edv: '0714006',
    name: 'Ortsgruppe Wetter e.V.',
  },
  {
    edv: '0714007',
    name: 'Ortsgruppe Wallau e.V.',
  },
  {
    edv: '0714009',
    name: 'Ortsgruppe Dautphetal-Buchenau e.V.',
  },
  {
    edv: '0714012',
    name: 'Ortsgruppe Gladenbach e.V.',
  },
  {
    edv: '0714013',
    name: 'Ortsgruppe Ebsdorfergrund e.V.',
  },
  {
    edv: '0714015',
    name: 'Ortsgruppe Allendorf-Hohenfels e.V.',
  },
  {
    edv: '0714018',
    name: 'Ortsgruppe Herzhausen e.V.',
  },
  {
    edv: '0715000',
    name: 'Bezirk Offenbach e.V.',
  },
  {
    edv: '0716000',
    name: 'Kreisverband Offenbach-Land e.V.',
  },
  {
    edv: '0716001',
    name: 'Ortsgruppe Obertshausen e.V.',
  },
  {
    edv: '0716003',
    name: 'Ortsverband Langen e.V. (Hessen)',
  },
  {
    edv: '0716004',
    name: 'Ortsverband Mühlheim am Main e.V.',
  },
  {
    edv: '0716005',
    name: 'Ortsgruppe Seligenstadt e.V.',
  },
  {
    edv: '0716006',
    name: 'Ortsverband Mainflingen e.V.',
  },
  {
    edv: '0716007',
    name: 'Ortsverband Neu-Isenburg e.V.',
  },
  {
    edv: '0716008',
    name: 'Ortsgruppe Heusenstamm e.V.',
  },
  {
    edv: '0716009',
    name: 'Ortsverband Rodgau e.V.',
  },
  {
    edv: '0716010',
    name: 'Ortsgruppe Egelsbach e.V.',
  },
  {
    edv: '0716012',
    name: 'Ortsgruppe Hainburg e.V.',
  },
  {
    edv: '0717000',
    name: 'Bezirk Rüsselsheim e.V.',
  },
  {
    edv: '0717001',
    name: 'Ortsgruppe Raunheim e.V.',
  },
  {
    edv: '0719000',
    name: 'Kreisverband Bergstrasse e.V.',
  },
  {
    edv: '0719001',
    name: 'Ortsverband Bensheim e.V.',
  },
  {
    edv: '0719002',
    name: 'Ortsverband Biblis e.V.',
  },
  {
    edv: '0719005',
    name: 'Ortsgruppe Fürth/Odw. e.V.',
  },
  {
    edv: '0719007',
    name: 'Ortsverband Heppenheim e.V.',
  },
  {
    edv: '0719009',
    name: 'Ortsverband Lampertheim e.V.',
  },
  {
    edv: '0719010',
    name: 'Ortsgruppe Lindenfels e.V.',
  },
  {
    edv: '0719011',
    name: 'Ortsgruppe Lorsch e.V.',
  },
  {
    edv: '0719013',
    name: 'Ortsgruppe Hess.-Neckartal/Neckarsteinach e.V.',
  },
  {
    edv: '0719015',
    name: 'Ortsverband Wald-Michelbach e.V.',
  },
  {
    edv: '0719016',
    name: 'Ortsgruppe Einhausen e.V.',
  },
  {
    edv: '0719019',
    name: 'Ortsgruppe Hirschhorn e.V.',
  },
  {
    edv: '0719020',
    name: 'Ortsverband Viernheim e.V.',
  },
  {
    edv: '0720000',
    name: 'Bezirk Giessen-Wetterau-Vogelsberg e.V.',
  },
  {
    edv: '0720001',
    name: 'Ortsgruppe Butzbach e.V.',
  },
  {
    edv: '0720003',
    name: 'Ortsgruppe Gedern',
  },
  {
    edv: '0720004',
    name: 'Ortsgruppe Buseck e.V.',
  },
  {
    edv: '0720005',
    name: 'Ortsgruppe Linden',
  },
  {
    edv: '0720006',
    name: 'Ortsgruppe Grünberg e.V.',
  },
  {
    edv: '0720007',
    name: 'Ortsgruppe Heuchelheim e.V.',
  },
  {
    edv: '0720008',
    name: 'Ortsgruppe Hirzenhain',
  },
  {
    edv: '0720011',
    name: 'Ortsgruppe Laubach e.V.',
  },
  {
    edv: '0720012',
    name: 'Ortsgruppe Lich e.V.',
  },
  {
    edv: '0720013',
    name: 'Ortsgruppe Lollar e.V.',
  },
  {
    edv: '0720014',
    name: 'Ortsgruppe Nidda e.V.',
  },
  {
    edv: '0720016',
    name: 'Ortsgruppe Biebertal e.V.',
  },
  {
    edv: '0720017',
    name: 'Ortsgruppe Dorheim  e.V.',
  },
  {
    edv: '0720018',
    name: 'Ortsgruppe Pohlheim e.V.',
  },
  {
    edv: '0720100',
    name: 'Ortsgruppe Alsfeld e.V.',
  },
  {
    edv: '0720200',
    name: 'Ortsgruppe Friedberg-Bad Nauheim e.V.',
  },
  {
    edv: '0720300',
    name: 'Kreisgruppe Gießen e.V.',
  },
  {
    edv: '0721000',
    name: 'Kreisverband Lahn-Dill e.V.',
  },
  {
    edv: '0721001',
    name: 'Ortsgruppe Ehringshausen e.V.',
  },
  {
    edv: '0721002',
    name: 'Ortsgruppe Hüttenberg e.V.',
  },
  {
    edv: '0721003',
    name: 'Ortsgruppe Waldgirmes-Naunheim-Dorlar e.V.',
  },
  {
    edv: '0721004',
    name: 'Ortsgruppe Wetzlar e.V.',
  },
  {
    edv: '0721005',
    name: 'Ortsgruppe Asslar e.V.',
  },
  {
    edv: '0721007',
    name: 'Ortsgruppe Solms e.V.',
  },
  {
    edv: '0723000',
    name: 'Kreisverband Wiesbaden e.V.',
  },
  {
    edv: '0723001',
    name: 'Kreisgruppe Wiesbaden und Schierstein e.V.',
  },
  {
    edv: '0723002',
    name: 'Kreisgruppe Rhein-Main Mainz-Kastel e.V.',
  },
  {
    edv: '0723003',
    name: 'Kreisgruppe Wiesbaden-Biebrich-Amöneburg',
  },
  {
    edv: '0723004',
    name: 'Kreisgruppe Nordenstadt/Wallau e.V.',
  },
  {
    edv: '0723005',
    name: 'Kreisgruppe Rheingau e.V.',
  },
  {
    edv: '0723010',
    name: 'Kreisgruppe Michelbach e.V.',
  },
  {
    edv: '0724000',
    name: 'Kreisverband Schwalm-Eder e.V.',
  },
  {
    edv: '0724001',
    name: 'Ortsgruppe Beiseförth e.V.',
  },
  {
    edv: '0724002',
    name: 'Ortsverband Borken (Hessen) e.V.',
  },
  {
    edv: '0724003',
    name: 'Ortsgruppe Neuental / Wabern e.V.',
  },
  {
    edv: '0724006',
    name: 'Ortsverband Fritzlar e.V.',
  },
  {
    edv: '0724007',
    name: 'Ortsverband Gudensberg e.V.',
  },
  {
    edv: '0724008',
    name: 'Ortsgruppe Homberg-Efze',
  },
  {
    edv: '0724009',
    name: 'Ortsgruppe Jesberg e.V.',
  },
  {
    edv: '0724012',
    name: 'Ortsgruppe Niederbeisheim',
  },
  {
    edv: '0724014',
    name: 'Ortsverband Schwalmstadt e.V.',
  },
  {
    edv: '0724016',
    name: 'Ortsgruppe Edermünde e.V.',
  },
  {
    edv: '0724017',
    name: 'Ortsverband Guxhagen-Melsungen e.V.',
  },
  {
    edv: '0724018',
    name: 'Ortsverband Gilserberg',
  },
  {
    edv: '0725000',
    name: 'Bezirk Rhein-Taunus',
  },
  {
    edv: '0725003',
    name: 'Ortsgruppe Idsteiner Land e.V.',
  },
  {
    edv: '0726000',
    name: 'Bezirk Werra-Meissner e.V.',
  },
  {
    edv: '0726001',
    name: 'Ortsgruppe Eschwege-Wanfried e.V.',
  },
  {
    edv: '0726002',
    name: 'Ortsgruppe Witzenhausen e.V.',
  },
  {
    edv: '0726003',
    name: 'Ortsverband Hessisch-Lichtenau e.V.',
  },
  {
    edv: '0726005',
    name: 'Ortsgruppe Herleshausen',
  },
  {
    edv: '0726006',
    name: 'Ortsgruppe Grossalmerode',
  },
  {
    edv: '0726004',
    name: 'Ortsgruppe Sontra e.V.',
  },
  {
    edv: '0727000',
    name: 'Kreisverband Odenwald e.V.',
  },
  {
    edv: '0727003',
    name: 'Ortsgruppe Bad König e.V.',
  },
  {
    edv: '0727012',
    name: 'Ortsgruppe Michelstadt-Erbach e.V.',
  },
  {
    edv: '0727014',
    name: 'Ortsgruppe Reichelsheim e.V.',
  },
  {
    edv: '0727018',
    name: 'Ortsgruppe Höchst im Odenwald e.V.',
  },
  {
    edv: '0727009',
    name: 'Ortsverband Breuberg e.V.',
  },
  {
    edv: '0700002',
    name: 'Ausbildungszentrum Region 2',
  },
  {
    edv: '0800000',
    name: 'Landesverband Niedersachsen e.V.',
  },
  {
    edv: '0821000',
    name: 'Bezirk Aller-Oste e.V.',
  },
  {
    edv: '0821001',
    name: 'Ortsgruppe Langwedel e.V.',
  },
  {
    edv: '0821002',
    name: 'Ortsgruppe Bremervörde e.V.',
  },
  {
    edv: '0821003',
    name: 'Ortsgruppe Dörverden e.V.',
  },
  {
    edv: '0821004',
    name: 'Ortsgruppe Fintel e.V.',
  },
  {
    edv: '0821006',
    name: 'Ortsgruppe Hemslingen/Söhlingen e.V.',
  },
  {
    edv: '0821007',
    name: 'Ortsgruppe Sottrum e.V.',
  },
  {
    edv: '0821008',
    name: 'Ortsgruppe Rotenburg (Wümme) e.V.',
  },
  {
    edv: '0821009',
    name: 'Ortsgruppe Scheeßel e.V.',
  },
  {
    edv: '0821010',
    name: 'Ortsgruppe Sittensen e.V.',
  },
  {
    edv: '0821012',
    name: 'Ortsgruppe Verden e.V.',
  },
  {
    edv: '0821013',
    name: 'Ortsgruppe Visselhövede e.V.',
  },
  {
    edv: '0821014',
    name: 'Ortsgruppe Zeven e.V.',
  },
  {
    edv: '0821015',
    name: 'Ortsgruppe Achim e.V.',
  },
  {
    edv: '0821016',
    name: 'Ortsgruppe Otterstedt e.V.',
  },
  {
    edv: '0822000',
    name: 'Bezirk Celle e.V.',
  },
  {
    edv: '0822001',
    name: 'Ortsgruppe Bergen e.V.',
  },
  {
    edv: '0822002',
    name: 'Ortsgruppe Celle e.V.',
  },
  {
    edv: '0822004',
    name: 'Ortsgruppe Hermannsburg e.V.',
  },
  {
    edv: '0822007',
    name: 'Ortsgruppe Wathlingen-Nienhagen e.V.',
  },
  {
    edv: '0822008',
    name: 'Ortsgruppe Wietze/Ovelgönne e.V.',
  },
  {
    edv: '0822009',
    name: 'Ortsgruppe Winsen/Aller e.V.',
  },
  {
    edv: '0822010',
    name: 'Ortsgruppe Unterlüss e.V.',
  },
  {
    edv: '0822011',
    name: 'Ortsgruppe Fassberg e.V.',
  },
  {
    edv: '0823000',
    name: 'Bezirk Cuxhaven-Osterholz e.V.',
  },
  {
    edv: '0823005',
    name: 'Ortsgruppe Cuxhaven e.V.',
  },
  {
    edv: '0823006',
    name: 'Ortsgruppe Dorum e.V.',
  },
  {
    edv: '0823007',
    name: 'Ortsgruppe Hagen im Bremischen e.V.',
  },
  {
    edv: '0823008',
    name: 'Ortsgruppe Hambergen e.V.',
  },
  {
    edv: '0823010',
    name: 'Ortsgruppe Lamstedt e.V.',
  },
  {
    edv: '0823011',
    name: 'Ortsgruppe Langen e.V.',
  },
  {
    edv: '0823012',
    name: 'Ortsgruppe Lilienthal e.V.',
  },
  {
    edv: '0823015',
    name: 'Ortsgruppe Otterndorf e.V.',
  },
  {
    edv: '0823016',
    name: 'Ortsgruppe Osterholz-Scharmbeck e.V.',
  },
  {
    edv: '0823017',
    name: 'Ortsgruppe Ritterhude e.V.',
  },
  {
    edv: '0823018',
    name: 'Ortsgruppe Schwanewede e.V.',
  },
  {
    edv: '0823019',
    name: 'Ortsgruppe Wehdel e.V.',
  },
  {
    edv: '0823020',
    name: 'Ortsgruppe Worpswede e.V.',
  },
  {
    edv: '0823002',
    name: 'Ortsgruppe Samtgemeinde Bederkesa e.V.',
  },
  {
    edv: '0825000',
    name: 'Bezirk Emsland e.V.',
  },
  {
    edv: '0825001',
    name: 'Ortsgruppe Bad Bentheim e.V.',
  },
  {
    edv: '0825003',
    name: 'Ortsgruppe Emsbüren e.V.',
  },
  {
    edv: '0825005',
    name: 'Ortsgruppe Haren e.V.',
  },
  {
    edv: '0825006',
    name: 'Ortsgruppe Haselünne e.V.',
  },
  {
    edv: '0825007',
    name: 'Ortsgruppe Holthausen-Biene e.V.',
  },
  {
    edv: '0825008',
    name: 'Ortsgruppe Lathen e.V.',
  },
  {
    edv: '0825009',
    name: 'Ortsgruppe Lingen e.V.',
  },
  {
    edv: '0825010',
    name: 'Ortsgruppe Meppen e.V.',
  },
  {
    edv: '0825011',
    name: 'Ortsgruppe Nordhorn e.V.',
  },
  {
    edv: '0825012',
    name: 'Ortsgruppe Osterwald/Neuenhaus e.V.',
  },
  {
    edv: '0825013',
    name: 'Ortsgruppe Papenburg e.V.',
  },
  {
    edv: '0825014',
    name: 'Ortsgruppe Salzbergen e.V.',
  },
  {
    edv: '0825015',
    name: 'Ortsgruppe Schüttorf e.V.',
  },
  {
    edv: '0825016',
    name: 'Ortsgruppe Werlte e.V.',
  },
  {
    edv: '0825017',
    name: 'Ortsgruppe Spelle e.V.',
  },
  {
    edv: '0825019',
    name: 'Ortsgruppe Thuine e.V.',
  },
  {
    edv: '0825020',
    name: 'Ortsgruppe Uelsen e.V.',
  },
  {
    edv: '0826000',
    name: 'Bezirk Göttingen e.V.',
  },
  {
    edv: '0826002',
    name: 'Ortsgruppe Bodenfelde e.V.',
  },
  {
    edv: '0826003',
    name: 'Ortsgruppe Bodenwerder e.V.',
  },
  {
    edv: '0826004',
    name: 'Ortsgruppe Adelebsen/Dransfeld e.V.',
  },
  {
    edv: '0826005',
    name: 'Ortsverband Eichsfeld e.V.',
  },
  {
    edv: '0826006',
    name: 'Ortsgruppe Einbeck e.V.',
  },
  {
    edv: '0826008',
    name: 'Ortsgruppe Göttingen e.V.',
  },
  {
    edv: '0826009',
    name: 'Ortsgruppe Grünenplan e.V.',
  },
  {
    edv: '0826011',
    name: 'Ortsgruppe Holzminden e.V.',
  },
  {
    edv: '0826012',
    name: 'Ortsgruppe Polle e.V.',
  },
  {
    edv: '0826013',
    name: 'Ortsgruppe Moringen e.V.',
  },
  {
    edv: '0826014',
    name: 'Ortsgruppe Northeim e.V.',
  },
  {
    edv: '0826015',
    name: 'Ortsgruppe Stadtoldendorf e.V.',
  },
  {
    edv: '0826016',
    name: 'Ortsgruppe Uslar e.V.',
  },
  {
    edv: '0826100',
    name: 'Ortsgruppe LPSN Hann.Münden e.V.',
  },
  {
    edv: '0826201',
    name: 'Ortsgruppe Bad Lauterberg e.V.',
  },
  {
    edv: '0826202',
    name: 'Ortsgruppe Herzberg e.V.',
  },
  {
    edv: '0826204',
    name: 'Ortsgruppe Westharz e.V.',
  },
  {
    edv: '0826203',
    name: 'Ortsgruppe Walkenried e.V.',
  },
  {
    edv: '0827000',
    name: 'Bezirk Hannover-Land e.V.',
  },
  {
    edv: '0827001',
    name: 'Ortsgruppe Barsinghausen e.V.',
  },
  {
    edv: '0827002',
    name: 'Ortsgruppe Burgdorf e.V.',
  },
  {
    edv: '0827004',
    name: 'Ortsgruppe Eldagsen e.V.',
  },
  {
    edv: '0827005',
    name: 'Ortsgruppe Empelde e.V.',
  },
  {
    edv: '0827006',
    name: 'Ortsgruppe Garbsen e.V.',
  },
  {
    edv: '0827007',
    name: 'Ortsgruppe Gehrden e.V.',
  },
  {
    edv: '0827008',
    name: 'Ortsgruppe Goltern e.V.',
  },
  {
    edv: '0827010',
    name: 'Ortsgruppe Hänigsen e.V.',
  },
  {
    edv: '0827011',
    name: 'Ortsgruppe Hemmingen e.V.',
  },
  {
    edv: '0827012',
    name: 'Ortsgruppe Laatzen e.V.',
  },
  {
    edv: '0827013',
    name: 'Ortsgruppe Langenhagen e.V.',
  },
  {
    edv: '0827014',
    name: 'Ortsgruppe Lehrte e.V.',
  },
  {
    edv: '0827015',
    name: 'Ortsgruppe Neustadt a.Rbge. e.V.',
  },
  {
    edv: '0827016',
    name: 'Ortsgruppe Pattensen e.V.',
  },
  {
    edv: '0827017',
    name: 'Ortsgruppe Seelze e.V.',
  },
  {
    edv: '0827018',
    name: 'Ortsgruppe Sehnde e.V.',
  },
  {
    edv: '0827019',
    name: 'Ortsgruppe Springe e.V.',
  },
  {
    edv: '0827020',
    name: 'Ortsgruppe Wedemark e.V.',
  },
  {
    edv: '0827021',
    name: 'Ortsgruppe Wennigsen e.V.',
  },
  {
    edv: '0827022',
    name: 'Ortsgruppe Wunstorf e.V.',
  },
  {
    edv: '0827024',
    name: 'Ortsgruppe Isernhagen e.V.',
  },
  {
    edv: '0827025',
    name: 'Ortsgruppe Poggenhagen e.V.',
  },
  {
    edv: '0827026',
    name: 'Ortsgruppe Krähenwinkel e.V.',
  },
  {
    edv: '0828000',
    name: 'Bezirk Hannover-Stadt e.V.',
  },
  {
    edv: '0828001',
    name: 'Ortsgruppe Anderten e.V.',
  },
  {
    edv: '0828002',
    name: 'Ortsgruppe Misburg e.V.',
  },
  {
    edv: '0828005',
    name: 'Ortsgruppe Badenstedt e.V.',
  },
  {
    edv: '0829001',
    name: 'Bezirk Braunschweig e.V.',
  },
  {
    edv: '0829002',
    name: 'Ortsgruppe Bad Harzburg e.V.',
  },
  {
    edv: '0829004',
    name: 'Ortsgruppe Braunlage - St. Andreasberg e.V.',
  },
  {
    edv: '0829005',
    name: 'Ortsgruppe Clausthal-Zellerfeld e.V.',
  },
  {
    edv: '0829006',
    name: 'Ortsgruppe Goslar e.V.',
  },
  {
    edv: '0829008',
    name: 'Ortsgruppe Langelsheim e.V.',
  },
  {
    edv: '0829102',
    name: 'Ortsgruppe Braunschweig e.V.',
  },
  {
    edv: '0829103',
    name: 'Ortsgruppe Hemkenrode e.V.',
  },
  {
    edv: '0829104',
    name: 'Ortsgruppe Sickte e.V.',
  },
  {
    edv: '0829105',
    name: 'Ortsgruppe Wenden e.V.',
  },
  {
    edv: '0829201',
    name: 'Ortsgruppe Edesbüttel',
  },
  {
    edv: '0829203',
    name: 'Ortsgruppe Gifhorn e.V.',
  },
  {
    edv: '0829205',
    name: 'Ortsgruppe Samtgemeinde Meinersen e.V.',
  },
  {
    edv: '0829208',
    name: 'Ortsgruppe Brome e.V.',
  },
  {
    edv: '0829209',
    name: 'Ortsgruppe Hankensbüttel-Wittingen e.V.',
  },
  {
    edv: '0829301',
    name: 'Ortsgruppe Helmstedt e.V.',
  },
  {
    edv: '0829302',
    name: 'Ortsgruppe Königslutter e.V.',
  },
  {
    edv: '0829303',
    name: 'Ortsgruppe Neu Büddenstedt e.V.',
  },
  {
    edv: '0829304',
    name: 'Ortsgruppe Schöningen e.V.',
  },
  {
    edv: '0829401',
    name: 'Ortsgruppe Salzgitter-Gebhardshagen e.V.',
  },
  {
    edv: '0829402',
    name: 'Ortsgruppe Salzgitter-Lebenstedt e.V.',
  },
  {
    edv: '0829403',
    name: 'Ortsgruppe Salzgitter-Thiede e.V.',
  },
  {
    edv: '0829405',
    name: 'Ortsgruppe Salzgitter-Bad e.V.',
  },
  {
    edv: '0829501',
    name: 'Ortsgruppe Dettum e.V.',
  },
  {
    edv: '0829503',
    name: 'Ortsgruppe Remlingen e.V.',
  },
  {
    edv: '0829504',
    name: 'Ortsgruppe Schladen e.V.',
  },
  {
    edv: '0829505',
    name: 'Ortsgruppe Üfingen e.V.',
  },
  {
    edv: '0829506',
    name: 'Ortsgruppe Wolfenbüttel e.V.',
  },
  {
    edv: '0829510',
    name: 'Ortsgruppe Schöppenstedt e.V.',
  },
  {
    edv: '0829601',
    name: 'Ortsgruppe Vorsfelde e.V.',
  },
  {
    edv: '0829602',
    name: 'Ortsgruppe Wolfsburg e.V.',
  },
  {
    edv: '0829106',
    name: 'Ortsgruppe Watenbüttel e.V.',
  },
  {
    edv: '0830000',
    name: 'Bezirk Hildesheim e.V.',
  },
  {
    edv: '0830001',
    name: 'Ortsgruppe Alfeld e.V.',
  },
  {
    edv: '0830002',
    name: 'Ortsgruppe Bad Salzdetfurth e.V.',
  },
  {
    edv: '0830003',
    name: 'Ortsgruppe Banteln e.V.',
  },
  {
    edv: '0830004',
    name: 'Ortsgruppe Bockenem e.V.',
  },
  {
    edv: '0830009',
    name: 'Ortsgruppe Harsum e.V.',
  },
  {
    edv: '0830010',
    name: 'Ortsgruppe Hildesheim e.V.',
  },
  {
    edv: '0830013',
    name: 'Ortsgruppe Lengede e.V.',
  },
  {
    edv: '0830014',
    name: 'Ortsgruppe Nordstemmen e.V.',
  },
  {
    edv: '0830015',
    name: 'Ortsgruppe Peine e.V.',
  },
  {
    edv: '0830016',
    name: 'Ortsgruppe Sarstedt e.V.',
  },
  {
    edv: '0830017',
    name: 'Ortsgruppe Söhlde e.V.',
  },
  {
    edv: '0831000',
    name: 'Bezirk Lüneburger Heide e.V.',
  },
  {
    edv: '0831005',
    name: 'Ortsgruppe Bad Bodenteich e.V.',
  },
  {
    edv: '0831008',
    name: 'Ortsgruppe Dannenberg/Elbe e.V.',
  },
  {
    edv: '0831009',
    name: 'Ortsgruppe Ebstorf e.V.',
  },
  {
    edv: '0831010',
    name: 'Ortsgruppe Fallingbostel e.V.',
  },
  {
    edv: '0831012',
    name: 'Ortsgruppe Hitzacker e.V.',
  },
  {
    edv: '0831013',
    name: 'Ortsgruppe Lüchow e.V.',
  },
  {
    edv: '0831014',
    name: 'Ortsgruppe Munster e.V.',
  },
  {
    edv: '0831016',
    name: 'Ortsgruppe Rosche e.V.',
  },
  {
    edv: '0831017',
    name: 'Ortsgruppe Soltau e.V.',
  },
  {
    edv: '0831019',
    name: 'Ortsgruppe Schwarmstedt e.V.',
  },
  {
    edv: '0831020',
    name: 'Ortsgruppe Stadensen e.V.',
  },
  {
    edv: '0831023',
    name: 'Ortsgruppe Walsrode e.V.',
  },
  {
    edv: '0831027',
    name: 'Ortsgruppe Zernin',
  },
  {
    edv: '0832000',
    name: 'Bezirk Nienburg/Weser e.V.',
  },
  {
    edv: '0832001',
    name: 'Ortsgruppe Eystrup e.V.',
  },
  {
    edv: '0832003',
    name: 'Ortsgruppe Nienburg/Weser e.V.',
  },
  {
    edv: '0832004',
    name: 'Ortsgruppe Rehburg-Loccum e.V.',
  },
  {
    edv: '0832006',
    name: 'Ortsgruppe Uchte e.V.',
  },
  {
    edv: '0833000',
    name: 'Bezirk Nordheide e.V.',
  },
  {
    edv: '0833001',
    name: 'Ortsgruppe Adendorf-Scharnebeck e.V.',
  },
  {
    edv: '0833002',
    name: 'Ortsgruppe Alt Garge e.V.',
  },
  {
    edv: '0833003',
    name: 'Ortsgruppe Bardowick e.V.',
  },
  {
    edv: '0833004',
    name: 'Ortsgruppe Buchholz e.V.',
  },
  {
    edv: '0833005',
    name: 'Ortsgruppe Dahlenburg e.V.',
  },
  {
    edv: '0833009',
    name: 'Ortsgruppe Hollenstedt e.V.',
  },
  {
    edv: '0833011',
    name: 'Ortsgruppe Lopautal e.V.',
  },
  {
    edv: '0833012',
    name: 'Ortsgruppe Lüneburg e.V.',
  },
  {
    edv: '0833013',
    name: 'Ortsgruppe Maschen e.V.',
  },
  {
    edv: '0833014',
    name: 'Ortsgruppe Neu Wulmstorf e.V.',
  },
  {
    edv: '0833016',
    name: 'Ortsgruppe Seevetal e.V.',
  },
  {
    edv: '0833018',
    name: 'Ortsgruppe Elbmarsch e.V.',
  },
  {
    edv: '0833019',
    name: 'Ortsgruppe Tostedt e.V.',
  },
  {
    edv: '0833020',
    name: 'Ortsgruppe Winsen/Luhe e.V.',
  },
  {
    edv: '0835000',
    name: 'Bezirk Osnabrück e.V.',
  },
  {
    edv: '0835001',
    name: 'Ortsgruppe Bersenbrück e.V.',
  },
  {
    edv: '0835003',
    name: 'Ortsgruppe Bramsche e.V.',
  },
  {
    edv: '0835004',
    name: 'Ortsgruppe Dissen/Bad Rothenf. e.V.',
  },
  {
    edv: '0835005',
    name: 'Ortsgruppe Fürstenau e.V.',
  },
  {
    edv: '0835006',
    name: 'Ortsgruppe Georgsmarienhütte e.V.',
  },
  {
    edv: '0835007',
    name: 'Ortsgruppe Burg Gretesch e.V.',
  },
  {
    edv: '0835008',
    name: 'Ortsgruppe Hagen am T.W. e.V.',
  },
  {
    edv: '0835009',
    name: 'Ortsgruppe Hasbergen e.V.',
  },
  {
    edv: '0835010',
    name: 'Ortsgruppe Melle e.V.',
  },
  {
    edv: '0835012',
    name: 'Ortsgruppe Obere Hunte e.V.',
  },
  {
    edv: '0835013',
    name: 'Ortsgruppe Osnabrück e.V.',
  },
  {
    edv: '0835014',
    name: 'Ortsgruppe Quakenbrück im Artland e.V.',
  },
  {
    edv: '0836000',
    name: 'Bezirk Ostfriesland e.V.',
  },
  {
    edv: '0836001',
    name: 'Ortsgruppe Aurich e.V.',
  },
  {
    edv: '0836003',
    name: 'Ortsgruppe Borkum e.V.',
  },
  {
    edv: '0836004',
    name: 'Ortsgruppe Bunde e.V.',
  },
  {
    edv: '0836006',
    name: 'Ortsgruppe Emden e.V.',
  },
  {
    edv: '0836007',
    name: 'Ortsgruppe Esens e.V.',
  },
  {
    edv: '0836009',
    name: 'Ortsgruppe Hage e.V.',
  },
  {
    edv: '0836012',
    name: 'Ortsgruppe Langeoog e.V.',
  },
  {
    edv: '0836013',
    name: 'Ortsgruppe Leer e.V.',
  },
  {
    edv: '0836014',
    name: 'Ortsgruppe Marienhafe e.V.',
  },
  {
    edv: '0836016',
    name: 'Ortsgruppe Norden e.V.',
  },
  {
    edv: '0836017',
    name: 'Ortsgruppe Norderney e.V.',
  },
  {
    edv: '0836018',
    name: 'Ortsgruppe Rhauderfehn-Ostrhauderfehn e.V.',
  },
  {
    edv: '0836024',
    name: 'Ortsgruppe Weener e.V.',
  },
  {
    edv: '0836025',
    name: 'Ortsgruppe Wiesmoor-Großfehn e.V.',
  },
  {
    edv: '0836026',
    name: 'Ortsgruppe Wittmund e.V.',
  },
  {
    edv: '0837000',
    name: 'Bezirk Stade e.V.',
  },
  {
    edv: '0837001',
    name: 'Ortsgruppe Buxtehude e.V.',
  },
  {
    edv: '0837002',
    name: 'Ortsgruppe Drochtersen e.V.',
  },
  {
    edv: '0837003',
    name: 'Ortsgruppe Harsefeld e.V.',
  },
  {
    edv: '0837005',
    name: 'Ortsgruppe Horneburg/Altes Land e.V.',
  },
  {
    edv: '0837009',
    name: 'Ortsgruppe Stade e.V.',
  },
  {
    edv: '0837011',
    name: 'Ortsgruppe Samtgemeinde Fredenbeck e.V.',
  },
  {
    edv: '0838000',
    name: 'Bezirk Weserbergland e.V.',
  },
  {
    edv: '0838003',
    name: 'Ortsgruppe Bad Pyrmont e.V.',
  },
  {
    edv: '0838004',
    name: 'Ortsgruppe Bakede e.V.',
  },
  {
    edv: '0838005',
    name: 'Ortsgruppe Beber-Rohrsen-Bad Münder e.V.',
  },
  {
    edv: '0838006',
    name: 'Ortsgruppe Bückeburg e.V.',
  },
  {
    edv: '0838007',
    name: 'Ortsgruppe Coppenbrügge e.V.',
  },
  {
    edv: '0838008',
    name: 'Ortsgruppe Haddessen e.V.',
  },
  {
    edv: '0838009',
    name: 'Ortsgruppe Hameln e.V.',
  },
  {
    edv: '0838010',
    name: 'Ortsgruppe Hessisch Oldendorf e.V.',
  },
  {
    edv: '0838011',
    name: 'Ortsgruppe Lauenau e.V.',
  },
  {
    edv: '0838012',
    name: 'Ortsgruppe Obernkirchen e.V.',
  },
  {
    edv: '0838013',
    name: 'Ortsgruppe Osterwald e.V.',
  },
  {
    edv: '0838014',
    name: 'Ortsgruppe Rinteln e.V.',
  },
  {
    edv: '0838015',
    name: 'Ortsgruppe Rolfshagen e.V.',
  },
  {
    edv: '0838016',
    name: 'Ortsgruppe Salzhemmendorf e.V.',
  },
  {
    edv: '0838017',
    name: 'Ortsgruppe Stadthagen e.V.',
  },
  {
    edv: '0838020',
    name: 'Ortsgruppe Bad Nenndorf e.V.',
  },
  {
    edv: '0839000',
    name: 'Bezirk Oldenburger Land - Diepholz e.V.',
  },
  {
    edv: '0839030',
    name: 'Ortsgruppe Barnstorf e.V.',
  },
  {
    edv: '0839031',
    name: 'Ortsgruppe Bassum e.V.',
  },
  {
    edv: '0839032',
    name: 'Ortsgruppe Bruchhausen-Vilsen e.V.',
  },
  {
    edv: '0839033',
    name: 'Ortsgruppe Diepholz e.V.',
  },
  {
    edv: '0839034',
    name: 'Ortsgruppe Samtgemeinde Kirchdorf e.V.',
  },
  {
    edv: '0839035',
    name: 'Ortsgruppe Stuhr e.V.',
  },
  {
    edv: '0839037',
    name: 'Ortsgruppe Syke e.V.',
  },
  {
    edv: '0839038',
    name: 'Ortsgruppe Twistringen e.V.',
  },
  {
    edv: '0839039',
    name: 'Ortsgruppe Weyhe e.V.',
  },
  {
    edv: '0839001',
    name: 'Ortsgruppe Bakum e.V.',
  },
  {
    edv: '0839002',
    name: 'Ortsgruppe Barssel e.V.',
  },
  {
    edv: '0839003',
    name: 'Ortsgruppe Cloppenburg e.V.',
  },
  {
    edv: '0839004',
    name: 'Ortsgruppe Damme e.V.',
  },
  {
    edv: '0839005',
    name: 'Ortsgruppe Delmenhorst e.V.',
  },
  {
    edv: '0839006',
    name: 'Ortsgruppe Dinklage e.V.',
  },
  {
    edv: '0839007',
    name: 'Ortsgruppe Emstek e.V.',
  },
  {
    edv: '0839009',
    name: 'Ortsgruppe Friesoythe e.V.',
  },
  {
    edv: '0839010',
    name: 'Ortsgruppe Ganderkesee e.V.',
  },
  {
    edv: '0839011',
    name: 'Ortsgruppe Garrel e.V.',
  },
  {
    edv: '0839012',
    name: 'Ortsgruppe Goldenstedt e.V.',
  },
  {
    edv: '0839014',
    name: 'Ortsgruppe Hatten-Sandkrug e.V.',
  },
  {
    edv: '0839015',
    name: 'Ortsgruppe Holdorf e.V.',
  },
  {
    edv: '0839016',
    name: 'Ortsgruppe Hude e.V.',
  },
  {
    edv: '0839019',
    name: 'Ortsgruppe Saterland e.V.',
  },
  {
    edv: '0839020',
    name: 'Ortsgruppe Vechta e.V.',
  },
  {
    edv: '0839021',
    name: 'Ortsgruppe Visbek e.V.',
  },
  {
    edv: '0839022',
    name: 'Ortsgruppe Wardenburg e.V.',
  },
  {
    edv: '0839023',
    name: 'Ortsgruppe Wildeshausen e.V.',
  },
  {
    edv: '0839024',
    name: 'Ortsgruppe Löningen e.V.',
  },
  {
    edv: '0839025',
    name: 'Ortsgruppe Steinfeld e.V.',
  },
  {
    edv: '0839026',
    name: 'Ortsgruppe Neuenkirchen-Vörden e.V.',
  },
  {
    edv: '0840000',
    name: 'Bezirk Oldenburg-Nord e.V.',
  },
  {
    edv: '0840001',
    name: 'Ortsgruppe Bad Zwischenahn e.V.',
  },
  {
    edv: '0840002',
    name: 'Ortsgruppe Stedinger Land e.V.',
  },
  {
    edv: '0840003',
    name: 'Ortsgruppe Bockhorn-Zetel e.V.',
  },
  {
    edv: '0840004',
    name: 'Ortsgruppe Brake (Unterweser) e.V.',
  },
  {
    edv: '0840005',
    name: 'Ortsgruppe Butjadingen e.V.',
  },
  {
    edv: '0840008',
    name: 'Ortsgruppe Nordenham e.V.',
  },
  {
    edv: '0840009',
    name: 'Ortsgruppe Oldenburg e.V.',
  },
  {
    edv: '0840010',
    name: 'Ortsgruppe Rastede e.V.',
  },
  {
    edv: '0840012',
    name: 'Ortsgruppe Schortens-Jever e.V.',
  },
  {
    edv: '0840013',
    name: 'Ortsgruppe Varel e.V.',
  },
  {
    edv: '0840014',
    name: 'Ortsgruppe Wangerland e.V.',
  },
  {
    edv: '0840015',
    name: 'Ortsgruppe Nordseeheilbad Wangerooge e.V.',
  },
  {
    edv: '0840016',
    name: 'Ortsgruppe Westerstede e.V.',
  },
  {
    edv: '0840017',
    name: 'Ortsgruppe Wilhelmshaven e.V.',
  },
  {
    edv: '0840019',
    name: 'Ortsgruppe Wiefelstede e.V.',
  },
  {
    edv: '0900000',
    name: 'Landesverband Nordrhein e.V.',
  },
  {
    edv: '0901000',
    name: 'Bezirk Aachen e.V.',
  },
  {
    edv: '0901001',
    name: 'Ortsgruppe Aachen e.V.',
  },
  {
    edv: '0901003',
    name: 'Ortsgruppe Alsdorf e.V.',
  },
  {
    edv: '0901004',
    name: 'Ortsgruppe Eschweiler e.V.',
  },
  {
    edv: '0901005',
    name: 'Ortsgruppe Würselen e.V.',
  },
  {
    edv: '0901006',
    name: 'Ortsgruppe Herzogenrath e.V.',
  },
  {
    edv: '0901008',
    name: 'Ortsgruppe Baesweiler',
  },
  {
    edv: '0901009',
    name: 'Ortsgruppe Stolberg  e.V.',
  },
  {
    edv: '0901010',
    name: 'Ortsgruppe Alsdorf-Hoengen e.V.',
  },
  {
    edv: '0901011',
    name: 'Ortsgruppe Weisweiler e.V.',
  },
  {
    edv: '0902000',
    name: 'Bezirk Bonn e.V.',
  },
  {
    edv: '0902011',
    name: 'Ausbildungszentrum Bonn-Mitte',
  },
  {
    edv: '0902012',
    name: 'Ausbildungszentrum Bad Godesberg',
  },
  {
    edv: '0902013',
    name: 'Ausbildungszentrum Beuel',
  },
  {
    edv: '0902014',
    name: 'Ausbildungszentrum Hardtberg',
  },
  {
    edv: '0902018',
    name: 'Ausbildungszentrum Rheinbach',
  },
  {
    edv: '0902019',
    name: 'Ausbildungszentrum Heimerzheim',
  },
  {
    edv: '0902022',
    name: 'Ausbildungszentrum Bornheim',
  },
  {
    edv: '0902024',
    name: 'Ausbildungszentrum Meckenheim',
  },
  {
    edv: '0902021',
    name: 'Ausbildungszentrum Gustav-Heinemann-Haus',
  },
  {
    edv: '0903000',
    name: 'Bezirk Kreis Düren e.V.',
  },
  {
    edv: '0903001',
    name: 'Ortsgruppe Jülich  e.V.',
  },
  {
    edv: '0903002',
    name: 'Ortsgruppe Aldenhoven e.V.',
  },
  {
    edv: '0903003',
    name: 'Ortsgruppe Linnich',
  },
  {
    edv: '0903004',
    name: 'Ortsgruppe Düren e.V.',
  },
  {
    edv: '0903005',
    name: 'Ortsgruppe Heimbach e.V.',
  },
  {
    edv: '0903006',
    name: 'Ortsgruppe Titz e.V.',
  },
  {
    edv: '0904000',
    name: 'Bezirk Düsseldorf e.V.',
  },
  {
    edv: '0905000',
    name: 'Bezirk Duisburg e.V.',
  },
  {
    edv: '0905001',
    name: 'Ortsgruppe Duisburg e.V.',
  },
  {
    edv: '0905002',
    name: 'Ortsgruppe Duisburg-Homberg e.V.',
  },
  {
    edv: '0905003',
    name: 'Ortsgruppe Rheinhausen e.V.',
  },
  {
    edv: '0905004',
    name: 'Ortsgruppe Walsum e.V.',
  },
  {
    edv: '0906000',
    name: 'Bezirk Rhein-Erft Kreis e.V.',
  },
  {
    edv: '0906001',
    name: 'Ortsgruppe Bedburg e.V.',
  },
  {
    edv: '0906002',
    name: 'Ortsgruppe Brühl e.V.',
  },
  {
    edv: '0906003',
    name: 'Ortsgruppe Elsdorf e.V.',
  },
  {
    edv: '0906004',
    name: 'Ortsgruppe Erftstadt e.V.',
  },
  {
    edv: '0906005',
    name: 'Ortsgruppe Frechen e.V.',
  },
  {
    edv: '0906006',
    name: 'Ortsgruppe Hürth e.V.',
  },
  {
    edv: '0906007',
    name: 'Ortsgruppe Kerpen e.V.',
  },
  {
    edv: '0906008',
    name: 'Ortsgruppe Bergheim e.V.',
  },
  {
    edv: '0906009',
    name: 'Ortsgruppe Pulheim e.V.',
  },
  {
    edv: '0906013',
    name: 'Ortsgruppe Wesseling e.V.',
  },
  {
    edv: '0907000',
    name: 'Bezirk Essen e.V.',
  },
  {
    edv: '0908000',
    name: 'Bezirk Kreis Euskirchen e.V.',
  },
  {
    edv: '0908002',
    name: 'Ortsgruppe Mechernich e.V.',
  },
  {
    edv: '0908003',
    name: 'Ortsgruppe Euskirchen e.V.',
  },
  {
    edv: '0908005',
    name: 'Ortsgruppe Kall e.V.',
  },
  {
    edv: '0908006',
    name: 'Ortsgruppe Bad Münstereifel e.V.',
  },
  {
    edv: '0909000',
    name: 'Bezirk Kreis Heinsberg e.V.',
  },
  {
    edv: '0909001',
    name: 'Ortsgruppe Birgden e.V.',
  },
  {
    edv: '0909002',
    name: 'Ortsgruppe Erkelenz e.V.',
  },
  {
    edv: '0909003',
    name: 'Ortsgruppe Geilenkirchen e.V.',
  },
  {
    edv: '0909005',
    name: 'Ortsgruppe Oberbruch e.V.',
  },
  {
    edv: '0909006',
    name: 'Ortsgruppe Wassenberg',
  },
  {
    edv: '0909007',
    name: 'Ortsgruppe Waldfeucht e.V.',
  },
  {
    edv: '0909008',
    name: 'Ortsgruppe Gerderath e.V.',
  },
  {
    edv: '0909009',
    name: 'Ortsgruppe Hückelhoven e.V.',
  },
  {
    edv: '0909010',
    name: 'Ortsgruppe Gangelt e.V.',
  },
  {
    edv: '0909011',
    name: 'Ortsgruppe Wegberg e.V.',
  },
  {
    edv: '0909012',
    name: 'Ortsgruppe Übach Palenberg e.V.',
  },
  {
    edv: '0910000',
    name: 'Bezirk Kreis Kleve e.V.',
  },
  {
    edv: '0910001',
    name: 'Ortsgruppe Emmerich e.V.',
  },
  {
    edv: '0910002',
    name: 'Ortsgruppe Kleve e.V.',
  },
  {
    edv: '0910003',
    name: 'Ortsgruppe Goch e.V.',
  },
  {
    edv: '0910004',
    name: 'Ortsgruppe Geldern-Walbeck e.V.',
  },
  {
    edv: '0910005',
    name: 'Ortsgruppe Kerken e.V.',
  },
  {
    edv: '0910006',
    name: 'Ortsgruppe Kevelaer e.V.',
  },
  {
    edv: '0910008',
    name: 'Ortsgruppe Issum-Sevelen e.V.',
  },
  {
    edv: '0910009',
    name: 'Ortsgruppe Straelen e.V.',
  },
  {
    edv: '0910012',
    name: 'Ortsgruppe Weeze e.V.',
  },
  {
    edv: '0910013',
    name: 'Ortsgruppe Rheurdt-Schaephuysen e.V.',
  },
  {
    edv: '0910014',
    name: 'Ortsgruppe Bedburg-Hau e.V.',
  },
  {
    edv: '0911000',
    name: 'Bezirk Köln e.V.',
  },
  {
    edv: '0911001',
    name: 'Ortsgruppe Köln-Dünnwald e.V.',
  },
  {
    edv: '0911002',
    name: 'Ortsgruppe Köln-Nord e.V.',
  },
  {
    edv: '0911003',
    name: 'Ortsgruppe Köln-Wahn e.V.',
  },
  {
    edv: '0911004',
    name: 'Ortsgruppe Köln-Mitte e.V.',
  },
  {
    edv: '0911005',
    name: 'Ortsgruppe Köln rrh-Süd e.V.',
  },
  {
    edv: '0911006',
    name: 'Ortsgruppe Porz e.V.',
  },
  {
    edv: '0911007',
    name: 'Ortsgruppe Rodenkirchen e.V.',
  },
  {
    edv: '0911009',
    name: 'Ortsgruppe Köln-West e.V.',
  },
  {
    edv: '0912000',
    name: 'Bezirk Krefeld e.V.',
  },
  {
    edv: '0912001',
    name: 'Ortsgruppe Bockum e.V.',
  },
  {
    edv: '0912002',
    name: 'Ortsgruppe Krefeld 1913 e.V.',
  },
  {
    edv: '0912003',
    name: 'Ortsgruppe Linn e.V.',
  },
  {
    edv: '0912004',
    name: 'Ortsgruppe Uerdingen 1927 e.V.',
  },
  {
    edv: '0913000',
    name: 'Bezirk Leverkusen e.V.',
  },
  {
    edv: '0914000',
    name: 'Kreis Mettmann e.V.',
  },
  {
    edv: '0914001',
    name: 'Ortsgruppe Angerland e.V.',
  },
  {
    edv: '0914002',
    name: 'Ortsgruppe Erkrath e.V.',
  },
  {
    edv: '0914003',
    name: 'Ortsgruppe Haan e.V.',
  },
  {
    edv: '0914004',
    name: 'Ortsgruppe Heiligenhaus e.V.',
  },
  {
    edv: '0914005',
    name: 'Ortsgruppe Hilden e.V.',
  },
  {
    edv: '0914007',
    name: 'Ortsgruppe Langenberg/Rheinland e.V.',
  },
  {
    edv: '0914008',
    name: 'Ortsgruppe Langenfeld e.V.',
  },
  {
    edv: '0914009',
    name: 'Ortsgruppe Mettmann e.V.',
  },
  {
    edv: '0914010',
    name: 'Ortsgruppe Ratingen e.V.',
  },
  {
    edv: '0914011',
    name: 'Ortsgruppe Velbert e.V.',
  },
  {
    edv: '0914012',
    name: 'Ortsgruppe Wülfrath e.V.',
  },
  {
    edv: '0914014',
    name: 'Ortsgruppe Neviges e.V.',
  },
  {
    edv: '0914015',
    name: 'Ortsverein Monheim am Rhein e.V.',
  },
  {
    edv: '0915000',
    name: 'Bezirk Mönchengladbach e.V.',
  },
  {
    edv: '0915001',
    name: 'Ortsgruppe Mönchengladbach e.V.',
  },
  {
    edv: '0915002',
    name: 'Ortsgruppe Rheydt e.V.',
  },
  {
    edv: '0915003',
    name: 'Ortsgruppe Wickrath e.V.',
  },
  {
    edv: '0915004',
    name: 'Ortsgruppe Rheindahlen e.V.',
  },
  {
    edv: '0916000',
    name: 'Bezirk Mülheim an der Ruhr e.V.',
  },
  {
    edv: '0917000',
    name: 'Bezirk Rhein-Kreis Neuss e.V.',
  },
  {
    edv: '0917001',
    name: 'Ortsgruppe Kaarst e.V.',
  },
  {
    edv: '0917003',
    name: 'Ortsgruppe Stadt Neuss e.V.',
  },
  {
    edv: '0917005',
    name: 'Ortsgruppe Dormagen e.V.',
  },
  {
    edv: '0917007',
    name: 'Ortsgruppe Grevenbroich e.V.',
  },
  {
    edv: '0917008',
    name: 'Ortsgruppe Korschenbroich e.V.',
  },
  {
    edv: '0917010',
    name: 'Ortsgruppe Hochneukirch e.V.',
  },
  {
    edv: '0917015',
    name: 'Ortsgruppe Meerbusch e.V.',
  },
  {
    edv: '0918000',
    name: 'Bezirk Oberberg. Kreis e.V.',
  },
  {
    edv: '0918002',
    name: 'Ortsgruppe Bergneustadt e.V.',
  },
  {
    edv: '0918003',
    name: 'Ortsgruppe Wiehl e.V.',
  },
  {
    edv: '0918005',
    name: 'Ortsgruppe Engelskirchen e.V.',
  },
  {
    edv: '0918006',
    name: 'Ortsgruppe Gummersbach e.V.',
  },
  {
    edv: '0918007',
    name: 'Ortsgruppe Marienheide e.V.',
  },
  {
    edv: '0918008',
    name: 'Ortsgruppe Morsbach e.V.',
  },
  {
    edv: '0918009',
    name: 'Ortsgruppe Nümbrecht e.V.',
  },
  {
    edv: '0918010',
    name: 'Ortsgruppe Reichshof e.V.',
  },
  {
    edv: '0918012',
    name: 'Ortsgruppe Waldbröl e.V.',
  },
  {
    edv: '0918014',
    name: 'Ortsgruppe Wipperfürth e.V.',
  },
  {
    edv: '0918015',
    name: 'Ortsgruppe Hückeswagen e.V.',
  },
  {
    edv: '0918016',
    name: 'Ortsgruppe Radevormwald e.V.',
  },
  {
    edv: '0918017',
    name: 'Ortsgruppe Lindlar e.V.',
  },
  {
    edv: '0919000',
    name: 'Bezirk Oberhausen e.V.',
  },
  {
    edv: '0920000',
    name: 'Bezirk Remscheid e.V.',
  },
  {
    edv: '0921000',
    name: 'Bezirk Rheinisch Berg.Kreis e.V.',
  },
  {
    edv: '0921001',
    name: 'Ortsgruppe Bensberg e.V.',
  },
  {
    edv: '0921002',
    name: 'Ortsgruppe Bergisch Gladbach e.V.',
  },
  {
    edv: '0921003',
    name: 'Ortsgruppe Leichlingen e.V.',
  },
  {
    edv: '0921004',
    name: 'Ortsgruppe Overath e.V.',
  },
  {
    edv: '0921005',
    name: 'Ortsgruppe Wermelskirchen e.V.',
  },
  {
    edv: '0921006',
    name: 'Ortsgruppe Burscheid e.V.',
  },
  {
    edv: '0921007',
    name: 'Ortsgruppe Rösrath e.V.',
  },
  {
    edv: '0921008',
    name: 'Ortsgruppe Kürten e.V.',
  },
  {
    edv: '0922000',
    name: 'Bezirk Rhein-Sieg e.V.',
  },
  {
    edv: '0922001',
    name: 'Ortsgruppe Bad Honnef-Unkel e.V.',
  },
  {
    edv: '0922002',
    name: 'Ortsgruppe Königswinter e.V.',
  },
  {
    edv: '0922003',
    name: 'Ortsgruppe Oberpleis e.V.',
  },
  {
    edv: '0922004',
    name: 'Ortsgruppe Eitorf e.V.',
  },
  {
    edv: '0922005',
    name: 'Ortsgruppe Az Hennef e.V.',
  },
  {
    edv: '0922006',
    name: 'Ortsgruppe St. Augustin e.V.',
  },
  {
    edv: '0922007',
    name: 'Ortsgruppe Lülsdorf e.V.',
  },
  {
    edv: '0922008',
    name: 'Ortsgruppe Ruppichteroth e.V.',
  },
  {
    edv: '0922009',
    name: 'Ortsgruppe Troisdorf e.V.',
  },
  {
    edv: '0922010',
    name: 'Ortsgruppe Siegburg e.V.',
  },
  {
    edv: '0922011',
    name: 'Ortsgruppe Lohmar e.V.',
  },
  {
    edv: '0923000',
    name: 'Bezirk Solingen e.V.',
  },
  {
    edv: '0924000',
    name: 'Bezirk Kreis Viersen',
  },
  {
    edv: '0924001',
    name: 'Ortsgruppe Dülken-Viersen e.V.',
  },
  {
    edv: '0924002',
    name: 'Ortsgruppe Viersen-Süchteln e.V.',
  },
  {
    edv: '0924003',
    name: 'Ortsgruppe Viersen e.V.',
  },
  {
    edv: '0924004',
    name: 'Ortsgruppe Anrath e.V.',
  },
  {
    edv: '0924005',
    name: 'Ortsgruppe Nettetal e.V.',
  },
  {
    edv: '0924006',
    name: 'Ortsgruppe Brüggen-Bracht e.V.',
  },
  {
    edv: '0924008',
    name: 'Ortsgruppe Grefrath e.V.',
  },
  {
    edv: '0924011',
    name: 'Ortsgruppe Kempen e.V.',
  },
  {
    edv: '0924013',
    name: 'Ortsgruppe Niederkrüchten e.V.',
  },
  {
    edv: '0924014',
    name: 'Ortsgruppe Schwalmtal e.V.',
  },
  {
    edv: '0924015',
    name: 'Ortsgruppe Tönisvorst e.V.',
  },
  {
    edv: '0924016',
    name: 'Ortsgruppe Willich e.V.',
  },
  {
    edv: '0925000',
    name: 'Bezirk Kreis Wesel e.V.',
  },
  {
    edv: '0925002',
    name: 'Ortsgruppe Dinslaken e.V.',
  },
  {
    edv: '0925003',
    name: 'Ortsgruppe Orsoy e.V.',
  },
  {
    edv: '0925004',
    name: 'Ortsgruppe Wesel e.V.',
  },
  {
    edv: '0925007',
    name: 'Ortsgruppe Moers e.V.',
  },
  {
    edv: '0925008',
    name: 'Ortsgruppe Neukirchen-Vluyn e.V.',
  },
  {
    edv: '0925009',
    name: 'Ortsgruppe Rheinberg e.V.',
  },
  {
    edv: '0925010',
    name: 'Ortsgruppe Moers-Rheinkamp e.V.',
  },
  {
    edv: '0925012',
    name: 'Ortsgruppe Voerde e.V.',
  },
  {
    edv: '0925014',
    name: 'Ortsgruppe Alpen e.V.',
  },
  {
    edv: '0926000',
    name: 'Bezirk Wuppertal e.V.',
  },
  {
    edv: '0926001',
    name: 'Bezirk Wuppertal e.V. Abt. Barmen',
  },
  {
    edv: '0926002',
    name: 'Bezirk Wuppertal e.V. Abt. Elberfeld-Vohwinkel',
  },
  {
    edv: '0926004',
    name: 'Bezirk Wuppertal e.V. Abt. Ronsdorf',
  },
  {
    edv: '0926005',
    name: 'Bezirk Wuppertal e.V. Abteilung Cronenberg',
  },
  {
    edv: '0926007',
    name: 'Bezirk Wuppertal e.V. Abt. Vohwinkel',
  },
  {
    edv: '0900001',
    name: 'Lehrer LV Nordrhein',
  },
  {
    edv: '1000000',
    name: 'Landesverband Rheinland-Pfalz e.V.',
  },
  {
    edv: '1001000',
    name: 'Bezirk Westerwald-Taunus e.V.',
  },
  {
    edv: '1001002',
    name: 'Ortsgruppe Bad Ems e.V.',
  },
  {
    edv: '1001003',
    name: 'Ortsgruppe Betzdorf/Kirchen e.V.',
  },
  {
    edv: '1001005',
    name: 'Ortsgruppe Diez e.V.',
  },
  {
    edv: '1001008',
    name: 'Ortsgruppe Freilingen e.V.',
  },
  {
    edv: '1001011',
    name: 'Ortsgruppe Hamm/Sieg e.V.',
  },
  {
    edv: '1001016',
    name: 'Ortsgruppe Katzenelnbogen',
  },
  {
    edv: '1001017',
    name: 'Ortsgruppe Montabaur e.V.',
  },
  {
    edv: '1001018',
    name: 'Ortsgruppe Nassau e.V.',
  },
  {
    edv: '1001019',
    name: 'Ortsgruppe Neuwied e.V.',
  },
  {
    edv: '1001021',
    name: 'Ortsgruppe Ransbach-Baumbach e.V.',
  },
  {
    edv: '1001022',
    name: 'Ortsgruppe Rengsdorf e.V.',
  },
  {
    edv: '1001024',
    name: 'Ortsgruppe Singhofen',
  },
  {
    edv: '1001026',
    name: 'Ortsgruppe Westerburg e.V.',
  },
  {
    edv: '1001027',
    name: 'Ortsgruppe Wirges e.V.',
  },
  {
    edv: '1001029',
    name: 'Ortsgruppe Puderbach e.V.',
  },
  {
    edv: '1001030',
    name: 'Ortsgruppe Ehlscheid e.V.',
  },
  {
    edv: '1001032',
    name: 'Ortsgruppe Altenkirchen e.V.',
  },
  {
    edv: '1001033',
    name: 'Ortsgruppe Neuerburg-Waldbreitbach e.V.',
  },
  {
    edv: '1001034',
    name: 'Ortsgruppe Dierdorf e.V.',
  },
  {
    edv: '1001035',
    name: 'Ortsgruppe Bad Marienberg e.V.',
  },
  {
    edv: '1001037',
    name: 'Ortsgruppe Heimbach-Weis e.V.',
  },
  {
    edv: '1001038',
    name: 'Ortsgruppe Verbandsgemeinde Wallmerod e.V.',
  },
  {
    edv: '1002000',
    name: 'Bezirk Rhein-Mosel',
  },
  {
    edv: '1002001',
    name: 'Ortsgruppe Koblenz e.V.',
  },
  {
    edv: '1002004',
    name: 'Ortsgruppe Bad Salzig e.V.',
  },
  {
    edv: '1002005',
    name: 'Ortsgruppe Boppard e.V.',
  },
  {
    edv: '1002007',
    name: 'Ortsgruppe Lahnstein e.V.',
  },
  {
    edv: '1002009',
    name: 'Ortsgruppe Cochem e.V.',
  },
  {
    edv: '1002011',
    name: 'Ortsgruppe Andernach e.V.',
  },
  {
    edv: '1002012',
    name: 'Ortsgruppe Mendig-Laacher See e.V.',
  },
  {
    edv: '1002013',
    name: 'Ortsgruppe Kelberg e.V.',
  },
  {
    edv: '1002014',
    name: 'Ortsgruppe Bad Neuenahr-Ahrweiler e.V.',
  },
  {
    edv: '1002015',
    name: 'Ortsgruppe Nastätten e.V.',
  },
  {
    edv: '1002016',
    name: 'Ortsgruppe Münstermaifeld e.V.',
  },
  {
    edv: '1002017',
    name: 'Ortsgruppe St. Goar e.V.',
  },
  {
    edv: '1002018',
    name: 'Ortsgruppe Kaub-Loreley e.V.',
  },
  {
    edv: '1002019',
    name: 'Ortsgruppe Mayen e.V.',
  },
  {
    edv: '1002021',
    name: 'Ortsgruppe Vallendar/Rhein e.V.',
  },
  {
    edv: '1002022',
    name: 'Ortsgruppe Emmelshausen e.V.',
  },
  {
    edv: '1002025',
    name: 'Ortsgruppe Untermosel e.V.',
  },
  {
    edv: '1002027',
    name: 'Ortsgruppe Remagen e.V.',
  },
  {
    edv: '1003000',
    name: 'Bezirk Eifel-Mosel',
  },
  {
    edv: '1003001',
    name: 'Ortsgruppe Bernkastel-Kues e.V.',
  },
  {
    edv: '1003002',
    name: 'Ortsgruppe Bitburg e.V.',
  },
  {
    edv: '1003003',
    name: 'Ortsgruppe Daun e.V.',
  },
  {
    edv: '1003004',
    name: 'Ortsgruppe Echternacherbrück/Irrel e.V.',
  },
  {
    edv: '1003005',
    name: 'Ortsgruppe Enkirch e.V.',
  },
  {
    edv: '1003006',
    name: 'Ortsgruppe Gerolstein e.V.',
  },
  {
    edv: '1003007',
    name: 'Ortsgruppe Gillenfeld e.V.',
  },
  {
    edv: '1003008',
    name: 'Ortsgruppe Hermeskeil e.V.',
  },
  {
    edv: '1003009',
    name: 'Ortsgruppe Hochwald - Kell e.V.',
  },
  {
    edv: '1003010',
    name: 'Ortsgruppe Jünkerath e.V.',
  },
  {
    edv: '1003011',
    name: 'Ortsgruppe Konz e.V.',
  },
  {
    edv: '1003013',
    name: 'Ortsgruppe Morbach e.V.',
  },
  {
    edv: '1003014',
    name: 'Ortsgruppe Obermosel e.V.',
  },
  {
    edv: '1003015',
    name: 'Ortsgruppe Oberweis e.V.',
  },
  {
    edv: '1003016',
    name: 'Ortsgruppe Prüm e.V.',
  },
  {
    edv: '1003017',
    name: 'Ortsgruppe Saarburg e.V.',
  },
  {
    edv: '1003018',
    name: 'Ortsgruppe Schweich e.V.',
  },
  {
    edv: '1003019',
    name: 'Ortsgruppe Stadtkyll e.V.',
  },
  {
    edv: '1003020',
    name: 'Ortsgruppe Speicher e.V.',
  },
  {
    edv: '1003022',
    name: 'Ortsgruppe Trier-Stadt e.V.',
  },
  {
    edv: '1003023',
    name: 'Ortsgruppe Trier-Zewen e.V.',
  },
  {
    edv: '1003026',
    name: 'Ortsgruppe Wittlich e.V.',
  },
  {
    edv: '1003029',
    name: 'Ortsgruppe Thalfang e.V.',
  },
  {
    edv: '1003032',
    name: 'Ortsgruppe Schalkenmehren e.V.',
  },
  {
    edv: '1004000',
    name: 'Bezirk Nahe-Hunsrück e.V.',
  },
  {
    edv: '1004002',
    name: 'Ortsgruppe Bad Kreuznach e.V.',
  },
  {
    edv: '1004003',
    name: 'Ortsgruppe Bad Münster am Stein e.V.',
  },
  {
    edv: '1004004',
    name: 'Ortsgruppe Baumholder e.V.',
  },
  {
    edv: '1004005',
    name: 'Ortsgruppe Birkenfeld/Nahe e.V.',
  },
  {
    edv: '1004007',
    name: 'Ortsgruppe Idar-Oberstein e.V.',
  },
  {
    edv: '1004008',
    name: 'Ortsgruppe Idar-Oberstein BW',
  },
  {
    edv: '1004009',
    name: 'Ortsgruppe Kastellaun e.V.',
  },
  {
    edv: '1004010',
    name: 'Ortsgruppe Kirchberg e.V.',
  },
  {
    edv: '1004011',
    name: 'Ortsgruppe Kirn/Nahe e.V.',
  },
  {
    edv: '1004013',
    name: 'Ortsgruppe Rockenhausen e.V.',
  },
  {
    edv: '1004015',
    name: 'Ortsgruppe Simmern e.V.',
  },
  {
    edv: '1004016',
    name: 'Ortsgruppe Bad Sobernheim e.V.',
  },
  {
    edv: '1004017',
    name: 'Ortsgruppe Stromberg e.V.',
  },
  {
    edv: '1004021',
    name: 'Ortsgruppe Rheinböllen e.V.',
  },
  {
    edv: '1004023',
    name: 'Ortsgruppe Sohren-Büchenbeuren e.V.',
  },
  {
    edv: '1005000',
    name: 'Bezirk Rheinhessen e.V.',
  },
  {
    edv: '1005001',
    name: 'Ortsgruppe Alzey',
  },
  {
    edv: '1005002',
    name: 'Ortsgruppe Bingen e.V.',
  },
  {
    edv: '1005003',
    name: 'Ortsgruppe Ingelheim a. Rhein e.V.',
  },
  {
    edv: '1005004',
    name: 'Ortsgruppe Mainz e.V.',
  },
  {
    edv: '1005005',
    name: 'Ortsgruppe Oppenheim e.V.',
  },
  {
    edv: '1005006',
    name: 'Ortsgruppe Worms',
  },
  {
    edv: '1005007',
    name: 'Ortsgruppe Nackenheim e.V.',
  },
  {
    edv: '1005008',
    name: 'Ortsgruppe Nierstein e.V.',
  },
  {
    edv: '1005011',
    name: 'Ortsgruppe Nieder-Olm / Wörrstadt e.V.',
  },
  {
    edv: '1005012',
    name: 'Ortsgruppe Gimbsheim',
  },
  {
    edv: '1005013',
    name: 'Ortsgruppe Sprendlingen-Gensingen e.V.',
  },
  {
    edv: '1005016',
    name: 'Ortsgruppe Uni Mainz e.V.',
  },
  {
    edv: '1005017',
    name: 'Ortsgruppe Osthofen e.V.',
  },
  {
    edv: '1006000',
    name: 'Bezirk Vorderpfalz',
  },
  {
    edv: '1006001',
    name: 'Ortsgruppe Altrip e.V.',
  },
  {
    edv: '1006002',
    name: 'Ortsgruppe Annweiler e.V.',
  },
  {
    edv: '1006003',
    name: 'Ortsgruppe Bad Dürkheim-Wachenheim e.V.',
  },
  {
    edv: '1006004',
    name: 'Ortsgruppe Frankenthal e.V.',
  },
  {
    edv: '1006006',
    name: 'Ortsgruppe Grünstadt e.V.',
  },
  {
    edv: '1006009',
    name: 'Ortsgruppe Landau e.V.',
  },
  {
    edv: '1006010',
    name: 'Ortsgruppe Limburgerhof e.V.',
  },
  {
    edv: '1006011',
    name: 'Ortsgruppe Ludwigshafen a. Rhein e.V.',
  },
  {
    edv: '1006012',
    name: 'Ortsgruppe Ludwigshafen-Oggersheim e.V.',
  },
  {
    edv: '1006013',
    name: 'Ortsgruppe Mussbach',
  },
  {
    edv: '1006014',
    name: 'Ortsgruppe Neuhofen e.V.',
  },
  {
    edv: '1006015',
    name: 'Ortsgruppe Neustadt an der Weinstrasse e.V.',
  },
  {
    edv: '1006016',
    name: 'Ortsgruppe Ramsen e.V.',
  },
  {
    edv: '1006017',
    name: 'Ortsgruppe Schifferstadt e.V.',
  },
  {
    edv: '1006018',
    name: 'Ortsgruppe Speyer e.V.',
  },
  {
    edv: '1006020',
    name: 'Ortsgruppe Wörth am Rhein e.V.',
  },
  {
    edv: '1006022',
    name: 'Ortsgruppe Kandel e.V.',
  },
  {
    edv: '1006024',
    name: 'Ortsgruppe Eisenberg e.V.',
  },
  {
    edv: '1007000',
    name: 'Bezirk Westpfalz e.V.',
  },
  {
    edv: '1007001',
    name: 'Ortsgruppe Kaiserslautern e.V.',
  },
  {
    edv: '1007003',
    name: 'Ortsgruppe Ramstein-Miesenbach e.V.',
  },
  {
    edv: '1007004',
    name: 'Ortsgruppe Dahn e.V.',
  },
  {
    edv: '1007005',
    name: 'Ortsgruppe Landstuhl e.V.',
  },
  {
    edv: '1007008',
    name: 'Ortsgruppe Pirmasens e.V.',
  },
  {
    edv: '1007010',
    name: 'Ortsgruppe Altenglan e.V.',
  },
  {
    edv: '1007011',
    name: 'Ortsgruppe Contwig e.V.',
  },
  {
    edv: '1007012',
    name: 'Ortsgruppe Rodenbach-Weilerbach e.V.',
  },
  {
    edv: '1007013',
    name: 'Ortsgruppe Kusel e.V.',
  },
  {
    edv: '1007014',
    name: 'Ortsgruppe Otterberg e.V.',
  },
  {
    edv: '1007015',
    name: 'Ortsgruppe Hauenstein e.V.',
  },
  {
    edv: '1007016',
    name: 'Ortsgruppe Heltersberg-Waldfischbach e.V.',
  },
  {
    edv: '1007017',
    name: 'Ortsgruppe Winnweiler e.V.',
  },
  {
    edv: '1100000',
    name: 'Landesverband Saar e.V.',
  },
  {
    edv: '1102000',
    name: 'Bezirk Homburg',
  },
  {
    edv: '1102001',
    name: 'Ortsgruppe Homburg e.V.',
  },
  {
    edv: '1102002',
    name: 'Ortsgruppe Kirkel e.V.',
  },
  {
    edv: '1102003',
    name: 'Ortsgruppe Höcherberg e.V.',
  },
  {
    edv: '1102004',
    name: 'Kreisgruppe Waldmohr e.V.',
  },
  {
    edv: '1102005',
    name: 'Ortsgruppe Blieskastel',
  },
  {
    edv: '1102006',
    name: 'Ortsgruppe St. Ingbert e.V.',
  },
  {
    edv: '1104000',
    name: 'Bezirk Merzig-Wadern',
  },
  {
    edv: '1104002',
    name: 'Ortsgruppe Losheim am See',
  },
  {
    edv: '1104003',
    name: 'Ortsgruppe Merzig e.V.',
  },
  {
    edv: '1104005',
    name: 'Ortsgruppe Wadern',
  },
  {
    edv: '1104006',
    name: 'Ortsgruppe Weiskirchen e.V.',
  },
  {
    edv: '1104007',
    name: 'Ortsgruppe Perl e.V.',
  },
  {
    edv: '1104008',
    name: 'Ortsgruppe Beckingen',
  },
  {
    edv: '1105000',
    name: 'Bezirk Neunkirchen e.V.',
  },
  {
    edv: '1105001',
    name: 'Ortsgruppe Landsweiler-Reden e.V.',
  },
  {
    edv: '1105002',
    name: 'Ortsgruppe Neunkirchen e.V.',
  },
  {
    edv: '1105003',
    name: 'Ortsgruppe Ottweiler e.V.',
  },
  {
    edv: '1105006',
    name: 'Ortsgruppe Wiebelskirchen e.V.',
  },
  {
    edv: '1105007',
    name: 'Ortsgruppe Illingen e.V.',
  },
  {
    edv: '1105008',
    name: 'Ortsgruppe Eppelborn e.V.',
  },
  {
    edv: '1107000',
    name: 'Bezirk Saarbrücken e.V.',
  },
  {
    edv: '1107001',
    name: 'Ortsgruppe Altenkessel',
  },
  {
    edv: '1107005',
    name: 'Ortsgruppe Dudweiler e.V.',
  },
  {
    edv: '1107006',
    name: 'Ortsgruppe Brebach-Fechingen e.V.',
  },
  {
    edv: '1107008',
    name: 'Ortsgruppe Friedrichsthal',
  },
  {
    edv: '1107010',
    name: 'Ortsgruppe Heusweiler',
  },
  {
    edv: '1107020',
    name: 'Ortsgruppe Sulzbach e.V.',
  },
  {
    edv: '1107021',
    name: 'Ortsgruppe Saarbrücken-Gersweiler',
  },
  {
    edv: '1107022',
    name: 'Ortsgruppe Ludweiler e.V.',
  },
  {
    edv: '1107023',
    name: 'Ortsgruppe Püttlingen e.V.',
  },
  {
    edv: '1107024',
    name: 'Ortsgruppe Völklingen e.V.',
  },
  {
    edv: '1107002',
    name: 'Ortsgruppe Saarbrücken',
  },
  {
    edv: '1107026',
    name: 'Ortsgruppe St. Johann e.V.',
  },
  {
    edv: '1108000',
    name: 'Bezirk Saarlouis e.V.',
  },
  {
    edv: '1108003',
    name: 'Ortsgruppe Dillingen/Saar e.V.',
  },
  {
    edv: '1108006',
    name: 'Ortsgruppe Saarlouis e.V.',
  },
  {
    edv: '1108007',
    name: 'Ortsgruppe Saarwellingen e.V.',
  },
  {
    edv: '1108008',
    name: 'Ortsgruppe Schwalbach e.V.',
  },
  {
    edv: '1108009',
    name: 'Ortsgruppe Siersburg e.V.',
  },
  {
    edv: '1108010',
    name: 'Ortsgruppe Überherrn',
  },
  {
    edv: '1108012',
    name: 'Ortsgruppe Lebach e.V.',
  },
  {
    edv: '1108013',
    name: 'Ortsgruppe Schmelz',
  },
  {
    edv: '1108014',
    name: 'Ortsgruppe Gresaubach e.V.',
  },
  {
    edv: '1108015',
    name: 'Ortsgruppe Wadgassen e.V.',
  },
  {
    edv: '1109000',
    name: 'Bezirk St. Wendel e.V.',
  },
  {
    edv: '1109001',
    name: 'Ortsgruppe Nonnweiler',
  },
  {
    edv: '1109003',
    name: 'Ortsgruppe Primstal',
  },
  {
    edv: '1109004',
    name: 'Ortsgruppe St. Wendel e.V.',
  },
  {
    edv: '1109006',
    name: 'Ortsgruppe Urexweiler e.V.',
  },
  {
    edv: '1109007',
    name: 'Ortsgruppe Nohfelden',
  },
  {
    edv: '1109009',
    name: 'Ortsgruppe Freisen e.V.',
  },
  {
    edv: '1109010',
    name: 'Ortsgruppe Schaumberger Land e.V.',
  },
  {
    edv: '1200000',
    name: 'Landesverband Schleswig-Holstein e.V.',
    domain: 'schleswig-holstein.dlrg.de',
  },
  {
    edv: '1201000',
    name: 'Kreis Dithmarschen',
    domain: 'kreis-dithmarschen.dlrg.de',
  },
  {
    edv: '1201003',
    name: 'Ortsgruppe Burg e.V.',
    domain: 'burg.dlrg.de',
  },
  {
    edv: '1201004',
    name: 'Ortsgruppe Büsum/Wesselburen e.V.',
    domain: 'buesum-wesselburen.dlrg.de',
  },
  {
    edv: '1201006',
    name: 'Ortsgruppe Südermarsch e.V.',
    domain: 'suedermarsch.dlrg.de',
  },
  {
    edv: '1201007',
    name: 'Ortsgruppe Heide e.V.',
    domain: 'heide.dlrg.de',
  },
  {
    edv: '1201010',
    name: 'Ortsgruppe Meldorf e.V.',
    domain: 'meldorf.dlrg.de',
  },
  {
    edv: '1201017',
    name: 'Ortsgruppe Hemmingstedt e.V.',
    domain: 'hemmingstedt.dlrg.de',
  },
  {
    edv: '1201001',
    name: 'Ortsgruppe Lunden e.V.',
    domain: 'lunden.dlrg.de',
  },
  {
    edv: '1205000',
    name: 'Kreisverband Schleswig-Flensburg e.V.',
    domain: 'schleswig-flensburg.dlrg.de',
  },
  {
    edv: '1205001',
    name: 'Ortsgruppe Glücksburg e.V.',
    domain: 'gluecksburg.dlrg.de',
  },
  {
    edv: '1205003',
    name: 'Ortsgruppe Norgaardholz e.V.',
    domain: 'norgaardholz.dlrg.de',
  },
  {
    edv: '1205004',
    name: 'Ortsgruppe Gelting-Golsmaas-Hasselberg e.V.',
    domain: 'gelting.dlrg.de',
  },
  {
    edv: '1205007',
    name: 'Stützpunkt Sörup-Satrup',
  },
  {
    edv: '1205008',
    name: 'Ortsgruppe Sieverstedt e.V.',
    domain: 'sieverstedt.dlrg.de',
  },
  {
    edv: '1205010',
    name: 'Ortsgruppe Waldeck-Schafflund e.V.',
    domain: 'waldeck-schafflund.dlrg.de',
  },
  {
    edv: '1205011',
    name: 'Ortsgruppe Jarplund-Weding e.V.',
    domain: 'jarplund-weding.dlrg.de',
  },
  {
    edv: '1205012',
    name: 'Ortsgruppe Holmarksee e.V.',
    domain: 'holmarksee.dlrg.de',
  },
  {
    edv: '1205013',
    name: 'Ortsgruppe Tarp e.V.',
    domain: 'tarp.dlrg.de',
  },
  {
    edv: '1205015',
    name: 'Ortsgruppe Harrislee e.V.',
    domain: 'harrislee.dlrg.de',
  },
  {
    edv: '1205018',
    name: 'Ortsgruppe Amt Langballig e.V.',
    domain: 'amt-langballig.dlrg.de',
  },
  {
    edv: '1214001',
    name: 'Ortsgruppe Kappeln e.V.',
    domain: 'kappeln.dlrg.de',
  },
  {
    edv: '1214002',
    name: 'Ortsgruppe Kropp e.V.',
    domain: 'kropp.dlrg.de',
  },
  {
    edv: '1214003',
    name: 'Ortsgruppe Schleswig e.V.',
    domain: 'schleswig.dlrg.de',
  },
  {
    edv: '1205016',
    name: 'Ortsgruppe Flensburg e.V.',
    domain: 'flensburg.dlrg.de',
  },
  {
    edv: '1208000',
    name: 'Ortsgruppe Kiel e.V.',
    domain: 'kiel.dlrg.de',
  },
  {
    edv: '1210000',
    name: 'Ortsgruppe Neumünster e.V.',
    domain: 'neumuenster.dlrg.de',
  },
  {
    edv: '1216000',
    name: 'Kreis Segeberg',
    domain: 'kreis-segeberg.dlrg.de',
  },
  {
    edv: '1216001',
    name: 'Ortsgruppe Bad Bramstedt e.V.',
    domain: 'bad-bramstedt.dlrg.de',
  },
  {
    edv: '1216002',
    name: 'Ortsgruppe Kaltenkirchen e.V.',
    domain: 'kaltenkirchen.dlrg.de',
  },
  {
    edv: '1216005',
    name: 'Ortsverein Itzstedt e.V.',
    domain: 'itzstedt.dlrg.de',
  },
  {
    edv: '1216007',
    name: 'Ortsgruppe Bad Segeberg e.V.',
    domain: 'bad-segeberg.dlrg.de',
  },
  {
    edv: '1216008',
    name: 'Ortsgruppe Ellerau e.V.',
    domain: 'ellerau.dlrg.de',
  },
  {
    edv: '1216010',
    name: 'Ortsgruppe Wahlstedt e.V.',
    domain: 'wahlstedt.dlrg.de',
  },
  {
    edv: '1216003',
    name: 'Ortsgruppe Wittenborn e.V.',
    domain: 'wittenborn.dlrg.de',
  },
  {
    edv: '1217000',
    name: 'Kreis Steinburg',
    domain: 'kreis-steinburg.dlrg.de',
  },
  {
    edv: '1207000',
    name: 'Ortsgruppe Itzehoe e.V.',
    domain: 'itzehoe.dlrg.de',
  },
  {
    edv: '1217001',
    name: 'Ortsgruppe Glückstadt e.V.',
    domain: 'glueckstadt.dlrg.de',
  },
  {
    edv: '1217002',
    name: 'Ortsgruppe Horst e.V.',
    domain: 'horst.dlrg.de',
  },
  {
    edv: '1221000',
    name: 'Lübeck e.V.',
    domain: 'luebeck.dlrg.de',
  },
  {
    edv: '1223000',
    name: 'Norderstedt e.V.',
    domain: 'norderstedt.dlrg.de',
  },
  {
    edv: '1216004',
    name: 'Stützpunkt Henstedt-Ulzburg',
    domain: 'henstedt-ulzburg.dlrg.de',
  },
  {
    edv: '1213000',
    name: 'Kreisverband Plön e.V.',
    domain: 'kreis-ploen.dlrg.de',
  },
  {
    edv: '1213001',
    name: 'Ortsgruppe Preetz e.V.',
    domain: 'preetz.dlrg.de',
  },
  {
    edv: '1213002',
    name: 'Ortsgruppe Schwentinental e.V.',
    domain: 'schwentinental.dlrg.de',
  },
  {
    edv: '1213003',
    name: 'Ortsgruppe Plön e.V.',
    domain: 'ploen.dlrg.de',
  },
  {
    edv: '1213004',
    name: 'Ortsgruppe Lütjenburg e.V.',
    domain: 'luetjenburg.dlrg.de',
  },
  {
    edv: '1213005',
    name: 'Ortsgruppe Schönberg e.V.',
    domain: 'schoenberg.dlrg.de',
  },
  {
    edv: '1213007',
    name: 'Ortsgruppe Selent e.V.',
    domain: 'selent.dlrg.de',
  },
  {
    edv: '1215000',
    name: 'Kreisverband Rendsburg-Eckernförde e.V.',
    domain: 'kreis-rendsburg-eckernfoerde.dlrg.de',
  },
  {
    edv: '1202000',
    name: 'Ortsgruppe Eckernförde e.V.',
    domain: 'eckernfoerde.dlrg.de',
  },
  {
    edv: '1208002',
    name: 'Ortsgruppe Felde e.V.',
  },
  {
    edv: '1208003',
    name: 'Ortsgruppe Kronshagen e.V.',
    domain: 'kronshagen.dlrg.de',
  },
  {
    edv: '1215005',
    name: 'Ortsgruppe Nortorf e.V.',
    domain: 'nortorf.dlrg.de',
  },
  {
    edv: '1215006',
    name: 'Ortsgruppe Rendsburg e.V.',
    domain: 'rendsburg.dlrg.de',
  },
  {
    edv: '1215007',
    name: 'Ortsgruppe Schacht-Audorf e.V.',
    domain: 'schacht-audorf.dlrg.de',
  },
  {
    edv: '1215014',
    name: 'Ortsgruppe Hohn e.V.',
    domain: 'hohn.dlrg.de',
  },
  {
    edv: '1215015',
    name: 'Ortsgruppe Büdelsdorf e.V.',
    domain: 'buedelsdorf.dlrg.de',
  },
  {
    edv: '1215016',
    name: 'Ortsgruppe Fockbek e.V.',
    domain: 'fockbek.dlrg.de',
  },
  {
    edv: '1215019',
    name: 'Ortsgruppe Aukrug e.V.',
    domain: 'aukrug.dlrg.de',
  },
  {
    edv: '1215020',
    name: 'Ortsgruppe Nübbel e.V.',
    domain: 'nuebbel.dlrg.de',
  },
  {
    edv: '1215009',
    name: 'Ortsgruppe Hohenwestedt e.V.',
    domain: 'hohenwestedt.dlrg.de',
  },
  {
    edv: '1211000',
    name: 'Kreis Ostholstein',
    domain: 'kreis-ostholstein.dlrg.de',
  },
  {
    edv: '1204001',
    name: 'Ortsgruppe Eutin e.V.',
    domain: 'eutin.dlrg.de',
  },
  {
    edv: '1204002',
    name: 'Ortsgruppe Malente e.V.',
    domain: 'malente.dlrg.de',
  },
  {
    edv: '1204003',
    name: 'Ortsgruppe Haffkrug-Scharbeutz e.V.',
    domain: 'haffkrug-scharbeutz.dlrg.de',
  },
  {
    edv: '1204006',
    name: 'Ortsgruppe Bad Schwartau e.V.',
    domain: 'bad-schwartau.dlrg.de',
  },
  {
    edv: '1204008',
    name: 'Ortsgruppe Lübecker Bucht e.V.',
    domain: 'luebecker-bucht.dlrg.de',
  },
  {
    edv: '1204010',
    name: 'Ortsgruppe Hutzfeld-Bosau e.V.',
    domain: 'hutzfeld-bosau.dlrg.de',
  },
  {
    edv: '1211001',
    name: 'Ortsgruppe Fehmarn e.V.',
    domain: 'fehmarn.dlrg.de',
  },
  {
    edv: '1211002',
    name: 'Ortsgruppe Großenbrode e.V.',
    domain: 'grossenbrode.dlrg.de',
  },
  {
    edv: '1211003',
    name: 'Ortsgruppe Heiligenhafen e.V.',
    domain: 'heiligenhafen.dlrg.de',
  },
  {
    edv: '1211005',
    name: 'Ortsgruppe Neustadt in Holstein e.V.',
    domain: 'neustadt-in-holstein.dlrg.de',
  },
  {
    edv: '1211006',
    name: 'Ortsgruppe Dahme e.V.',
    domain: 'dahme.dlrg.de',
  },
  {
    edv: '1211007',
    name: 'Ortsgruppe Kellenhusen e.V.',
    domain: 'kellenhusen.dlrg.de',
  },
  {
    edv: '1211008',
    name: 'Ortsgruppe Lensahn e.V.',
    domain: 'lensahn.dlrg.de',
  },
  {
    edv: '1211010',
    name: 'Ortsgruppe Grömitz e.V.',
    domain: 'groemitz.dlrg.de',
  },
  {
    edv: '1211009',
    name: 'Ortsgruppe Weissenhäuser Strand e.V.',
    domain: 'weissenhaeuser-strand.dlrg.de',
  },
  {
    edv: '1211004',
    name: 'Ortsgruppe Bliesdorf-Brodau e.V.',
    domain: 'bliesdorf-brodau.dlrg.de',
  },
  {
    edv: '1209000',
    name: 'Kreisverband Herzogtum Lauenburg e.V.',
    domain: 'kreis-herzogtum-lauenburg.dlrg.de',
  },
  {
    edv: '1209001',
    name: 'Ortsgruppe Büchen e.V.',
    domain: 'buechen.dlrg.de',
  },
  {
    edv: '1209003',
    name: 'Ortsgruppe Mölln e.V.',
    domain: 'moelln.dlrg.de',
  },
  {
    edv: '1209005',
    name: 'Ortsgruppe Pogeez-Holstendorf e.V.',
    domain: 'pogeez.dlrg.de',
  },
  {
    edv: '1209006',
    name: 'Ortsgruppe Ratzeburg e.V.',
    domain: 'ratzeburg.dlrg.de',
  },
  {
    edv: '1209007',
    name: 'Ortsgruppe Steinhorst e.V.',
    domain: 'steinhorst.dlrg.de',
  },
  {
    edv: '1209008',
    name: 'Ortsgruppe Schwarzenbek e.V.',
    domain: 'schwarzenbek.dlrg.de',
  },
  {
    edv: '1209009',
    name: 'Ortsgruppe Groß Sarau e.V.',
    domain: 'gross-sarau.dlrg.de',
  },
  {
    edv: '1220000',
    name: 'Ortsgruppe Sachsenwald e.V.',
    domain: 'sachsenwald.dlrg.de',
  },
  {
    edv: '1212000',
    name: 'Kreisverband Pinneberg e.V.',
    domain: 'kreis-pinneberg.dlrg.de',
  },
  {
    edv: '1212001',
    name: 'Ortsgruppe Elmshorn e.V.',
    domain: 'elmshorn.dlrg.de',
  },
  {
    edv: '1212002',
    name: 'Ortsgruppe Halstenbek-Rellingen-Schenefeld e.V.',
    domain: 'halstenbek-rellingen-schenefeld.dlrg.de',
  },
  {
    edv: '1212003',
    name: 'Ortsgruppe Helgoland e.V.',
    domain: 'helgoland.dlrg.de',
  },
  {
    edv: '1212005',
    name: 'Ortsgruppe Pinneberg e.V.',
    domain: 'pinneberg.dlrg.de',
  },
  {
    edv: '1212006',
    name: 'Ortsgruppe Quickborn e.V.',
    domain: 'quickborn.dlrg.de',
  },
  {
    edv: '1212007',
    name: 'Ortsgruppe Region Uetersen e.V.',
    domain: 'region-uetersen.dlrg.de',
  },
  {
    edv: '1212008',
    name: 'Ortsgruppe Barmstedt e.V.',
    domain: 'barmstedt.dlrg.de',
  },
  {
    edv: '1212009',
    name: 'Ortsgruppe Hörnerkirchen e.V.',
    domain: 'hoernerkirchen.dlrg.de',
  },
  {
    edv: '1222000',
    name: 'Ortsgruppe Wedel e.V.',
    domain: 'wedel.dlrg.de',
  },
  {
    edv: '1203000',
    name: 'Kreisverband Nordfriesland e.V.',
    domain: 'kv-nordfriesland.dlrg.de',
  },
  {
    edv: '1203001',
    name: 'Ortsgruppe Tönning/Eiderstedt e.V.',
    domain: 'toenning-eiderstedt.dlrg.de',
  },
  {
    edv: '1203002',
    name: 'Ortsgruppe St. Peter-Ording e.V.',
    domain: 'st-peter-ording.dlrg.de',
  },
  {
    edv: '1206000',
    name: 'Ortsgruppe Husum e.V.',
    domain: 'husum.dlrg.de',
  },
  {
    edv: '1219001',
    name: 'Ortsgruppe Niebüll e.V.',
    domain: 'niebuell.dlrg.de',
  },
  {
    edv: '1219003',
    name: 'Ortsgruppe Ladelund e.V.',
    domain: 'ladelund.dlrg.de',
  },
  {
    edv: '1219004',
    name: 'Ortsgruppe Sylt e.V.',
    domain: 'sylt.dlrg.de',
  },
  {
    edv: '1219006',
    name: 'Ortsgruppe Stadum e.V.',
    domain: 'stadum.dlrg.de',
  },
  {
    edv: '1219007',
    name: 'Ortsgruppe Insel Föhr e.V.',
    domain: 'insel-foehr.dlrg.de',
  },
  {
    edv: '1219008',
    name: 'Ortsgruppe Amt Süderlügum e.V.',
    domain: 'amt-suederluegum.dlrg.de',
  },
  {
    edv: '1218100',
    name: 'Kreis Stormarn',
  },
  {
    edv: '1218001',
    name: 'Ortsgruppe Ahrensburg e.V.',
    domain: 'ahrensburg.dlrg.de',
  },
  {
    edv: '1218002',
    name: 'Ortsgruppe Bad Oldesloe e.V.',
    domain: 'oldesloe.dlrg.de',
  },
  {
    edv: '1218003',
    name: 'Ortsgruppe Bargteheide e.V.',
    domain: 'bargteheide.dlrg.de',
  },
  {
    edv: '1218004',
    name: 'Ortsgruppe Reinfeld e.V.',
    domain: 'reinfeld.dlrg.de',
  },
  {
    edv: '1220002',
    name: 'Ortsgruppe Barsbüttel e.V.',
    domain: 'barsbuettel.dlrg.de',
  },
  {
    edv: '1218000',
    name: 'Ortsgruppe Stormarn e.V.',
    domain: 'stormarn.dlrg.de',
  },
  {
    edv: '1300000',
    name: 'Landesverband Westfalen e.V.',
  },
  {
    edv: '1301000',
    name: 'Bezirk Hochsauerland e.V.',
  },
  {
    edv: '1301001',
    name: 'Ortsgruppe Amecke e.V.',
  },
  {
    edv: '1301002',
    name: 'Ortsgruppe Arnsberg e.V.',
  },
  {
    edv: '1301003',
    name: 'Ortsgruppe Brilon e.V.',
  },
  {
    edv: '1301004',
    name: 'Ortsgruppe Eslohe e.V.',
  },
  {
    edv: '1301006',
    name: 'Ortsgruppe Winterberg-Niedersfeld e.V.',
  },
  {
    edv: '1301007',
    name: 'Ortsgruppe Hallenberg',
  },
  {
    edv: '1301008',
    name: 'Ortsgruppe Langscheid e.V.',
  },
  {
    edv: '1301009',
    name: 'Ortsgruppe Meschede e.V.',
  },
  {
    edv: '1301010',
    name: 'Ortsgruppe Neheim-Hüsten e.V.',
  },
  {
    edv: '1301011',
    name: 'Ortsgruppe Olsberg e.V.',
  },
  {
    edv: '1301013',
    name: 'Ortsgruppe Sundern e.V.',
  },
  {
    edv: '1301014',
    name: 'Ortsgruppe Schmallenberg e.V.',
  },
  {
    edv: '1302000',
    name: 'Bezirk Kreis Warendorf e.V.',
  },
  {
    edv: '1302001',
    name: 'Ortsgruppe Ahlen e.V.',
  },
  {
    edv: '1302002',
    name: 'Ortsgruppe Beckum e.V.',
  },
  {
    edv: '1302003',
    name: 'Ortsgruppe Ennigerloh e.V.',
  },
  {
    edv: '1302005',
    name: 'Ortsgruppe Oelde e.V.',
  },
  {
    edv: '1302006',
    name: 'Ortsgruppe Drensteinfurt e.V.',
  },
  {
    edv: '1302007',
    name: 'Ortsgruppe Sassenberg e.V.',
  },
  {
    edv: '1302008',
    name: 'Ortsgruppe Telgte e.V.',
  },
  {
    edv: '1302009',
    name: 'Ortsgruppe Warendorf e.V.',
  },
  {
    edv: '1302010',
    name: 'Ortsgruppe Ostbevern e.V.',
  },
  {
    edv: '1302011',
    name: 'Ortsgruppe Everswinkel',
  },
  {
    edv: '1303000',
    name: 'Bezirk Nördl. Ostwestfalen e.V.',
  },
  {
    edv: '1303002',
    name: 'Ortsgruppe Bünde e.V.',
  },
  {
    edv: '1303003',
    name: 'Ortsgruppe Espelkamp e.V.',
  },
  {
    edv: '1303005',
    name: 'Ortsgruppe Herford e.V.',
  },
  {
    edv: '1303007',
    name: 'Ortsgruppe Löhne e.V.',
  },
  {
    edv: '1303008',
    name: 'Ortsgruppe Minden e.V.',
  },
  {
    edv: '1303009',
    name: 'Ortsgruppe Bad Oeynhausen e.V.',
  },
  {
    edv: '1303010',
    name: 'Ortsgruppe Preussisch Oldendorf e.V.',
  },
  {
    edv: '1303011',
    name: 'Ortsgruppe Rahden e.V.',
  },
  {
    edv: '1303016',
    name: 'Ortsgruppe Porta Westfalica e.V.',
  },
  {
    edv: '1303017',
    name: 'Ortsgruppe Vlotho e.V.',
  },
  {
    edv: '1303019',
    name: 'Ortsgruppe Gehlenbeck e.V.',
  },
  {
    edv: '1303022',
    name: 'Ortsgruppe Enger/Spenge e.V.',
  },
  {
    edv: '1303023',
    name: 'Ortsgruppe Kirchlengern e.V.',
  },
  {
    edv: '1304000',
    name: 'Bezirk Kreis Borken e.V.',
  },
  {
    edv: '1304001',
    name: 'Ortsgruppe Bocholt e.V.',
  },
  {
    edv: '1304002',
    name: 'Ortsgruppe Borken e.V.',
  },
  {
    edv: '1304003',
    name: 'Ortsgruppe Rhede e.V.',
  },
  {
    edv: '1304005',
    name: 'Ortsgruppe Ahaus e.V.',
  },
  {
    edv: '1304006',
    name: 'Ortsgruppe Vreden e.V.',
  },
  {
    edv: '1304007',
    name: 'Ortsgruppe Schöppingen e.V.',
  },
  {
    edv: '1304008',
    name: 'Ortsgruppe Heiden e.V.',
  },
  {
    edv: '1304009',
    name: 'Ortsgruppe Reken e.V.',
  },
  {
    edv: '1304010',
    name: 'Ortsgruppe Gronau e.V.',
  },
  {
    edv: '1304012',
    name: 'Ortsgruppe Alstätte e.V.',
  },
  {
    edv: '1304013',
    name: 'Ortsgruppe Velen-Ramsdorf e.V.',
  },
  {
    edv: '1304014',
    name: 'Ortsgruppe Stadtlohn e.V.',
  },
  {
    edv: '1305000',
    name: 'Bezirk Bochum e.V.',
  },
  {
    edv: '1305002',
    name: 'Ortsgruppe Linden-Dahlhausen e.V.',
  },
  {
    edv: '1305003',
    name: 'Ortsgruppe Bochum-Mitte e.V.',
  },
  {
    edv: '1305004',
    name: 'Ortsgruppe Bochum-Süd e.V.',
  },
  {
    edv: '1305005',
    name: 'Ortsgruppe Bochum-Langendreer/Werne e.V.',
  },
  {
    edv: '1305008',
    name: 'Ortsgruppe Wattenscheid e.V.',
  },
  {
    edv: '1306000',
    name: 'Bezirk Kreis Coesfeld e.V.',
  },
  {
    edv: '1306001',
    name: 'Ortsgruppe Billerbeck e.V.',
  },
  {
    edv: '1306002',
    name: 'Ortsgruppe Coesfeld e.V.',
  },
  {
    edv: '1306003',
    name: 'Ortsgruppe Dülmen e.V.',
  },
  {
    edv: '1306005',
    name: 'Ortsgruppe Lette e.V.',
  },
  {
    edv: '1306006',
    name: 'Ortsgruppe Nottuln e.V.',
  },
  {
    edv: '1306007',
    name: 'Ortsgruppe Havixbeck e.V.',
  },
  {
    edv: '1306008',
    name: 'Ortsgruppe Ascheberg-Herbern e.V.',
  },
  {
    edv: '1306009',
    name: 'Ortsgruppe Lüdinghausen e.V.',
  },
  {
    edv: '1306010',
    name: 'Ortsgruppe Nordkirchen e.V.',
  },
  {
    edv: '1306011',
    name: 'Ortsgruppe Olfen e.V.',
  },
  {
    edv: '1306012',
    name: 'Ortsgruppe Senden e.V.',
  },
  {
    edv: '1307000',
    name: 'Bezirk Dortmund e.V.',
  },
  {
    edv: '1307001',
    name: 'Kreisgruppe Castrop-Rauxel e.V.',
  },
  {
    edv: '1307002',
    name: 'Ortsgruppe Dortmund-Brackel e.V.',
  },
  {
    edv: '1307003',
    name: 'Ortsgruppe Derne e.V.',
  },
  {
    edv: '1307004',
    name: 'Ortsgruppe Dortmund-Eving e.V.',
  },
  {
    edv: '1307005',
    name: 'Ortsgruppe Hörde e.V.',
  },
  {
    edv: '1307006',
    name: 'Ortsgruppe Lütgendortmund e.V.',
  },
  {
    edv: '1307007',
    name: 'Ortsgruppe Dortmund-Mengede e.V.',
  },
  {
    edv: '1307008',
    name: 'Ortsgruppe Dortmund-Mitte e.V.',
  },
  {
    edv: '1307009',
    name: 'Kreisgruppe Lünen e.V.',
  },
  {
    edv: '1307010',
    name: 'Ortsgruppe Hombruch e.V.',
  },
  {
    edv: '1307011',
    name: 'Ortsgruppe Dortmund-Scharnhorst e.V.',
  },
  {
    edv: '1307012',
    name: 'Ortsgruppe Aplerbeck e.V.',
  },
  {
    edv: '1307013',
    name: 'Ortsgruppe Dorstfeld e.V.',
  },
  {
    edv: '1308000',
    name: 'Bezirk Emscher-Lippe-Land e.V.',
  },
  {
    edv: '1308001',
    name: 'Ortsgruppe Bottrop e.V.',
  },
  {
    edv: '1308002',
    name: 'Ortsgruppe Datteln e.V.',
  },
  {
    edv: '1308003',
    name: 'Ortsgruppe Dorsten e.V.',
  },
  {
    edv: '1308004',
    name: 'Ortsgruppe Gladbeck e.V.',
  },
  {
    edv: '1308005',
    name: 'Ortsgruppe Herten e.V.',
  },
  {
    edv: '1308006',
    name: 'Ortsgruppe Marl e.V.',
  },
  {
    edv: '1308007',
    name: 'Ortsgruppe Recklinghausen e.V.',
  },
  {
    edv: '1308008',
    name: 'Ortsgruppe Waltrop e.V.',
  },
  {
    edv: '1308010',
    name: 'Ortsgruppe Haltern e.V.',
  },
  {
    edv: '1309000',
    name: 'Bezirk Gelsenkirchen e.V.',
  },
  {
    edv: '1309001',
    name: 'Ortsgruppe Gelsenkirchen-Buer e.V.',
  },
  {
    edv: '1309002',
    name: 'Ortsgruppe Gelsenkirchen-Horst e.V.',
  },
  {
    edv: '1309003',
    name: 'Ortsgruppe Gelsenkirchen-Mitte e.V.',
  },
  {
    edv: '1311000',
    name: 'Bezirk Hagen/Ennepe-Ruhr e.V.',
  },
  {
    edv: '1311011',
    name: 'Ortsgruppe Hattingen-Blankenstein e.V.',
  },
  {
    edv: '1311012',
    name: 'Ortsgruppe Hattingen-Süd e.V.',
  },
  {
    edv: '1311002',
    name: 'Ortsgruppe Ennepetal e.V.',
  },
  {
    edv: '1311003',
    name: 'Ortsgruppe Gevelsberg  e.V.',
  },
  {
    edv: '1311004',
    name: 'Ortsgruppe Hagen e.V.',
  },
  {
    edv: '1311005',
    name: 'Ortsgruppe Hasslinghausen e.V.',
  },
  {
    edv: '1311006',
    name: 'Ortsgruppe Herdecke e.V.',
  },
  {
    edv: '1311007',
    name: 'Ortsgruppe Schwelm e.V.',
  },
  {
    edv: '1311008',
    name: 'Ortsgruppe Sprockhövel e.V.',
  },
  {
    edv: '1311009',
    name: 'Ortsgruppe Wetter/Ruhr e.V.',
  },
  {
    edv: '1311010',
    name: 'Ortsgruppe Hohenlimburg e.V.',
  },
  {
    edv: '1312000',
    name: 'Bezirk Hamm e.V.',
  },
  {
    edv: '1312002',
    name: 'Ortsgruppe Bönen e.V.',
  },
  {
    edv: '1312003',
    name: 'Ortsgruppe Hamm e.V.',
  },
  {
    edv: '1312004',
    name: 'Ortsgruppe Heessen e.V.',
  },
  {
    edv: '1312007',
    name: 'Ortsgruppe Welver e.V.',
  },
  {
    edv: '1312008',
    name: 'Ortsgruppe Hamm-Nordwest e.V.',
  },
  {
    edv: '1313000',
    name: 'Bezirk Hellweg e.V.',
  },
  {
    edv: '1313001',
    name: 'Ortsgruppe Bergkamen e.V.',
  },
  {
    edv: '1313002',
    name: 'Ortsgruppe Fröndenberg e.V.',
  },
  {
    edv: '1313003',
    name: 'Ortsgruppe Holzwickede e.V.',
  },
  {
    edv: '1313004',
    name: 'Ortsgruppe Kamen e.V.',
  },
  {
    edv: '1313005',
    name: 'Ortsgruppe Massen e.V.',
  },
  {
    edv: '1313006',
    name: 'Ortsgruppe Glückaufkaserne',
  },
  {
    edv: '1313007',
    name: 'Ortsgruppe Unna e.V.',
  },
  {
    edv: '1313008',
    name: 'Ortsgruppe Werne e.V.',
  },
  {
    edv: '1313010',
    name: 'Ortsgruppe Selm e.V.',
  },
  {
    edv: '1313011',
    name: 'Ortsgruppe Ergste-Villigst-Hennen e.V.',
  },
  {
    edv: '1313012',
    name: 'Ortsgruppe Schwerte e.V.',
  },
  {
    edv: '1313013',
    name: 'Ortsgruppe Westhofen-Garenfeld e.V.',
  },
  {
    edv: '1313014',
    name: 'Ortsgruppe Dellwig e.V.',
  },
  {
    edv: '1314000',
    name: 'Bezirk Herne/Wanne-Eickel e.V.',
  },
  {
    edv: '1314001',
    name: 'Ortsgruppe Herne e.V.',
  },
  {
    edv: '1314002',
    name: 'Ortsgruppe Wanne-Eickel e.V.',
  },
  {
    edv: '1315000',
    name: 'Bezirk Hochstift Paderborn e.V.',
  },
  {
    edv: '1315001',
    name: 'Ortsgruppe Bad Driburg e.V.',
  },
  {
    edv: '1315002',
    name: 'Ortsgruppe Bad Lippspringe e.V.',
  },
  {
    edv: '1315003',
    name: 'Ortsgruppe Brakel e.V.',
  },
  {
    edv: '1315005',
    name: 'Ortsgruppe Delbrück e.V.',
  },
  {
    edv: '1315006',
    name: 'Ortsgruppe Höxter e.V.',
  },
  {
    edv: '1315007',
    name: 'Ortsgruppe Lichtenau e.V.',
  },
  {
    edv: '1315008',
    name: 'Ortsgruppe Marsberg e.V.',
  },
  {
    edv: '1315010',
    name: 'Ortsgruppe Paderborn e.V.',
  },
  {
    edv: '1315011',
    name: 'Ortsgruppe Salzkotten e.V.',
  },
  {
    edv: '1315012',
    name: 'Ortsgruppe Schloss Neuhaus',
  },
  {
    edv: '1315014',
    name: 'Ortsgruppe Warburg e.V.',
  },
  {
    edv: '1315015',
    name: 'Ortsgruppe Bad Wünnenberg e.V.',
  },
  {
    edv: '1315016',
    name: 'Ortsgruppe Büren e.V.',
  },
  {
    edv: '1315017',
    name: 'Ortsgruppe Natzungen e.V.',
  },
  {
    edv: '1315018',
    name: 'Ortsgruppe Atteln e.V.',
  },
  {
    edv: '1315019',
    name: 'Ortsgruppe Altenbeken e.V.',
  },
  {
    edv: '1315021',
    name: 'Ortsgruppe Peckelsheim e.V.',
  },
  {
    edv: '1315022',
    name: 'Ortsgruppe Hövelhof e.V.',
  },
  {
    edv: '1317000',
    name: 'Bezirk Lippe e.V.',
  },
  {
    edv: '1317001',
    name: 'Ortsgruppe Augustdorf',
  },
  {
    edv: '1317002',
    name: 'Ortsgruppe Barntrup',
  },
  {
    edv: '1317003',
    name: 'Ortsgruppe Blomberg',
  },
  {
    edv: '1317004',
    name: 'Ortsgruppe Detmold',
  },
  {
    edv: '1317006',
    name: 'Ortsgruppe Extertal',
  },
  {
    edv: '1317009',
    name: 'Ortsgruppe Lage',
  },
  {
    edv: '1317010',
    name: 'Ortsgruppe Lemgo',
  },
  {
    edv: '1317011',
    name: 'Ortsgruppe Lügde',
  },
  {
    edv: '1317012',
    name: 'Ortsgruppe Oerlinghausen',
  },
  {
    edv: '1317013',
    name: 'Ortsgruppe Bad Salzuflen',
  },
  {
    edv: '1317014',
    name: 'Ortsgruppe Schieder-Schwalenberg',
  },
  {
    edv: '1317016',
    name: 'Ortsgruppe Steinheim',
  },
  {
    edv: '1318000',
    name: 'Bezirk Kreis Soest e.V.',
  },
  {
    edv: '1318002',
    name: 'Ortsgruppe Störmede e.V.',
  },
  {
    edv: '1318003',
    name: 'Ortsgruppe Erwitte e.V.',
  },
  {
    edv: '1318004',
    name: 'Ortsgruppe Lippstadt e.V.',
  },
  {
    edv: '1318005',
    name: 'Ortsgruppe Benninghausen e.V.',
  },
  {
    edv: '1318006',
    name: 'Ortsgruppe Geseke e.V.',
  },
  {
    edv: '1318008',
    name: 'Ortsgruppe Soest e.V.',
  },
  {
    edv: '1318010',
    name: 'Ortsgruppe Werl e.V.',
  },
  {
    edv: '1318011',
    name: 'Ortsgruppe Warstein e.V.',
  },
  {
    edv: '1318012',
    name: 'Ortsgruppe Rüthen e.V.',
  },
  {
    edv: '1318013',
    name: 'Ortsgruppe Liesborn e.V.',
  },
  {
    edv: '1318014',
    name: 'Ortsgruppe Anröchte e.V.',
  },
  {
    edv: '1319000',
    name: 'Bezirk Märkischer Kreis e.V.',
  },
  {
    edv: '1319001',
    name: 'Ortsgruppe Altena e.V.',
  },
  {
    edv: '1319002',
    name: 'Ortsgruppe Herscheid e.V.',
  },
  {
    edv: '1319003',
    name: 'Ortsgruppe Kierspe e.V.',
  },
  {
    edv: '1319004',
    name: 'Ortsgruppe Lüdenscheid e.V.',
  },
  {
    edv: '1319005',
    name: 'Ortsgruppe Meinerzhagen e.V.',
  },
  {
    edv: '1319006',
    name: 'Ortsgruppe Nachrodt e.V.',
  },
  {
    edv: '1319007',
    name: 'Ortsgruppe Plettenberg e.V.',
  },
  {
    edv: '1319008',
    name: 'Ortsgruppe Werdohl e.V.',
  },
  {
    edv: '1319009',
    name: 'Ortsgruppe Halver e.V.',
  },
  {
    edv: '1319010',
    name: 'Ortsgruppe Neuenrade e.V.',
  },
  {
    edv: '1319011',
    name: 'Ortsgruppe Hemer e.V.',
  },
  {
    edv: '1319012',
    name: 'Ortsgruppe Iserlohn e.V.',
  },
  {
    edv: '1319013',
    name: 'Ortsgruppe Letmathe e.V.',
  },
  {
    edv: '1319014',
    name: 'Ortsgruppe Menden e.V.',
  },
  {
    edv: '1319015',
    name: 'Ortsgruppe Schalksmühle e.V.',
  },
  {
    edv: '1320000',
    name: 'Bezirk Münster e.V.',
  },
  {
    edv: '1321000',
    name: 'Bezirk Steinfurt e.V.',
  },
  {
    edv: '1321001',
    name: 'Ortsgruppe Emsdetten e.V.',
  },
  {
    edv: '1321002',
    name: 'Ortsgruppe Ibbenbüren e.V.',
  },
  {
    edv: '1321003',
    name: 'Ortsgruppe Lengerich e.V.',
  },
  {
    edv: '1321004',
    name: 'Ortsgruppe Mettingen e.V.',
  },
  {
    edv: '1321005',
    name: 'Ortsgruppe Neuenkirchen/Wettringen e.V.',
  },
  {
    edv: '1321006',
    name: 'Ortsgruppe Nordwalde e.V.',
  },
  {
    edv: '1321007',
    name: 'Ortsgruppe Recke e.V.',
  },
  {
    edv: '1321008',
    name: 'Ortsgruppe Rheine e.V.',
  },
  {
    edv: '1321010',
    name: 'Ortsgruppe Westerkappeln e.V.',
  },
  {
    edv: '1321011',
    name: 'Ortsgruppe Burgsteinfurt e.V.',
  },
  {
    edv: '1321012',
    name: 'Ortsgruppe Lienen e.V.',
  },
  {
    edv: '1321013',
    name: 'Ortsgruppe Greven e.V.',
  },
  {
    edv: '1321014',
    name: 'Ortsgruppe Borghorst e.V.',
  },
  {
    edv: '1321015',
    name: 'Ortsgruppe Altenberge e.V.',
  },
  {
    edv: '1321016',
    name: 'Ortsgruppe Hörstel e.V.',
  },
  {
    edv: '1322000',
    name: 'Bezirk Siegen-Wittgenstein e.V.',
  },
  {
    edv: '1322001',
    name: 'Ortsgruppe Bad Berleburg e.V.',
  },
  {
    edv: '1322002',
    name: 'Ortsgruppe Eiserfeld e.V.',
  },
  {
    edv: '1322003',
    name: 'Ortsgruppe Freudenberg e.V.',
  },
  {
    edv: '1322004',
    name: 'Ortsgruppe Weidenau e.V.',
  },
  {
    edv: '1322005',
    name: 'Ortsgruppe Kreuztal e.V.',
  },
  {
    edv: '1322006',
    name: 'Ortsgruppe Bad Laasphe e.V.',
  },
  {
    edv: '1322007',
    name: 'Ortsgruppe Neunkirchen e.V.',
  },
  {
    edv: '1322008',
    name: 'Ortsgruppe Siegen e.V.',
  },
  {
    edv: '1322010',
    name: 'Ortsgruppe Burbach e.V.',
  },
  {
    edv: '1323000',
    name: 'Bezirk Südsauerland e.V.',
  },
  {
    edv: '1323001',
    name: 'Ortsgruppe Attendorn e.V.',
  },
  {
    edv: '1323002',
    name: 'Ortsgruppe Lennestadt e.V.',
  },
  {
    edv: '1323003',
    name: 'Ortsgruppe Olpe e.V.',
  },
  {
    edv: '1323004',
    name: 'Ortsgruppe Welschen-Ennest e.V.',
  },
  {
    edv: '1323005',
    name: 'Ortsgruppe Wenden e.V.',
  },
  {
    edv: '1323006',
    name: 'Ortsgruppe Oberhundem e.V.',
  },
  {
    edv: '1323007',
    name: 'Ortsgruppe Drolshagen e.V.',
  },
  {
    edv: '1324000',
    name: 'Bezirk Witten e.V.',
  },
  {
    edv: '1324001',
    name: 'Ortsgruppe Witten-Herbede e.V.',
  },
  {
    edv: '1324002',
    name: 'Ortsgruppe Witten-Mitte e.V.',
  },
  {
    edv: '1324004',
    name: 'Ortsgruppe Annen-Bommern e.V.',
  },
  {
    edv: '1325000',
    name: 'Bezirk Kreis Gütersloh e.V.',
  },
  {
    edv: '1325001',
    name: 'Ortsgruppe Gütersloh e.V.',
  },
  {
    edv: '1325002',
    name: 'Ortsgruppe Halle/Westfalen e.V.',
  },
  {
    edv: '1325003',
    name: 'Ortsgruppe Harsewinkel e.V.',
  },
  {
    edv: '1325004',
    name: 'Ortsgruppe Herzebrock-Clarholz e.V.',
  },
  {
    edv: '1325005',
    name: 'Ortsgruppe Langenberg e.V.',
  },
  {
    edv: '1325007',
    name: 'Ortsgruppe Rheda-Wiedenbrück e.V.',
  },
  {
    edv: '1325008',
    name: 'Ortsgruppe Rietberg e.V.',
  },
  {
    edv: '1325009',
    name: 'Ortsgruppe Schloss Holte-Stukenbrock e.V.',
  },
  {
    edv: '1325010',
    name: 'Ortsgruppe Steinhagen e.V.',
  },
  {
    edv: '1325011',
    name: 'Ortsgruppe Verl e.V.',
  },
  {
    edv: '1325012',
    name: 'Stützpunkt Versmold',
  },
  {
    edv: '1326000',
    name: 'Bezirk Stadt Bielefeld e.V.',
  },
  {
    edv: '1326001',
    name: 'Ortsgruppe Bielefeld e.V.',
  },
  {
    edv: '1326002',
    name: 'Ortsgruppe Brackwede e.V.',
  },
  {
    edv: '1326003',
    name: 'Ortsgruppe Brake  e.V.',
  },
  {
    edv: '1326004',
    name: 'Ortsgruppe Senne e.V.',
  },
  {
    edv: '1326005',
    name: 'Ortsgruppe Sennestadt e.V.',
  },
  {
    edv: '1400000',
    name: 'Landesverband Württemberg e.V.',
  },
  {
    edv: '1401000',
    name: 'Bezirk Bodenseekreis',
  },
  {
    edv: '1401001',
    name: 'Ortsgruppe Immenstaad',
  },
  {
    edv: '1401002',
    name: 'Ortsgruppe Friedrichshafen',
  },
  {
    edv: '1401003',
    name: 'Ortsgruppe Meersburg',
  },
  {
    edv: '1401004',
    name: 'Ortsgruppe Sipplingen',
  },
  {
    edv: '1401005',
    name: 'Ortsgruppe Langenargen',
  },
  {
    edv: '1401006',
    name: 'Ortsgruppe Überlingen',
  },
  {
    edv: '1401007',
    name: 'Ortsgruppe Uhldingen-Mühlhofen',
  },
  {
    edv: '1401008',
    name: 'Ortsgruppe Deggenhausertal',
  },
  {
    edv: '1401009',
    name: 'Ortsgruppe Salem',
  },
  {
    edv: '1401010',
    name: 'Ortsgruppe Bermatingen-Markdorf',
  },
  {
    edv: '1401011',
    name: 'Ortsgruppe Tettnang',
  },
  {
    edv: '1401012',
    name: 'Ortsgruppe Meckenbeuren',
  },
  {
    edv: '1402000',
    name: 'Bezirk Heidenheim-Brenz',
  },
  {
    edv: '1402001',
    name: 'Ortsgruppe Gerstetten',
  },
  {
    edv: '1402002',
    name: 'Ortsgruppe Giengen/Brenz',
  },
  {
    edv: '1402003',
    name: 'Ortsgruppe Heidenheim / Brenz',
  },
  {
    edv: '1402005',
    name: 'Ortsgruppe Herbrechtingen',
  },
  {
    edv: '1402006',
    name: 'Ortsgruppe Kösingen',
  },
  {
    edv: '1403000',
    name: 'Bezirk Donau',
  },
  {
    edv: '1403001',
    name: 'Ortsgruppe Langenau',
  },
  {
    edv: '1403002',
    name: 'Ortsgruppe Blaubeuren',
  },
  {
    edv: '1403005',
    name: 'Ortsgruppe Allmendingen',
  },
  {
    edv: '1403006',
    name: 'Ortsgruppe Oberdischingen-Erbach',
  },
  {
    edv: '1403007',
    name: 'Ortsgruppe Ulm',
  },
  {
    edv: '1403008',
    name: 'Ortsgruppe Ulm - Bundeswehr',
  },
  {
    edv: '1404000',
    name: 'Bezirk Ludwigsburg',
  },
  {
    edv: '1404001',
    name: 'Ortsgruppe Asperg',
  },
  {
    edv: '1404002',
    name: 'Ortsgruppe Besigheim/Walheim',
  },
  {
    edv: '1404003',
    name: 'Ortsgruppe Bietigheim-Bissingen',
  },
  {
    edv: '1404004',
    name: 'Ortsgruppe Kornwestheim',
  },
  {
    edv: '1404005',
    name: 'Ortsgruppe Mundelsheim',
  },
  {
    edv: '1404006',
    name: 'Ortsgruppe Ditzingen',
  },
  {
    edv: '1404008',
    name: 'Ortsgruppe Vaihingen/Enz',
  },
  {
    edv: '1404009',
    name: 'Ortsgruppe Ludwigsburg/Remseck',
  },
  {
    edv: '1404010',
    name: 'Ortsgruppe Oberes Bottwartal',
  },
  {
    edv: '1404011',
    name: 'Ortsgruppe Sachsenheim',
  },
  {
    edv: '1404012',
    name: 'Ortsgruppe Bönnigheim/Kirchheim',
  },
  {
    edv: '1405000',
    name: 'Bezirk Hohenlohekreis',
  },
  {
    edv: '1405001',
    name: 'Ortsgruppe Künzelsau',
  },
  {
    edv: '1405002',
    name: 'Ortsgruppe Michelbach / a.W.',
  },
  {
    edv: '1405003',
    name: 'Ortsgruppe Öhringen',
  },
  {
    edv: '1405004',
    name: 'Ortsgruppe Pfedelbach',
  },
  {
    edv: '1405005',
    name: 'Ortsgruppe Waldenburg',
  },
  {
    edv: '1406000',
    name: 'Bezirk Federsee',
  },
  {
    edv: '1406002',
    name: 'Ortsgruppe Pfullendorf',
  },
  {
    edv: '1406004',
    name: 'Ortsgruppe Biberach/Riss',
  },
  {
    edv: '1406005',
    name: 'Ortsgruppe Riedlingen',
  },
  {
    edv: '1406006',
    name: 'Ortsgruppe Uttenweiler',
  },
  {
    edv: '1406007',
    name: 'Ortsgruppe Ochsenhausen',
  },
  {
    edv: '1406008',
    name: 'Ortsgruppe Bad Saulgau',
  },
  {
    edv: '1406009',
    name: 'Ortsgruppe Sigmaringen',
  },
  {
    edv: '1406010',
    name: 'Ortsgruppe Krauchenwies-Messkirch',
  },
  {
    edv: '1406011',
    name: 'Ortsgruppe Bad Buchau',
  },
  {
    edv: '1406013',
    name: 'Ortsgruppe Ertingen',
  },
  {
    edv: '1406014',
    name: 'Ortsgruppe Laupheim',
  },
  {
    edv: '1406015',
    name: 'Ortsgruppe Illmensee',
  },
  {
    edv: '1407000',
    name: 'Bezirk Fils e.V.',
  },
  {
    edv: '1407001',
    name: 'Ortsgruppe Reichenbach/Fils',
  },
  {
    edv: '1407002',
    name: 'Ortsgruppe Ebersbach/Fils',
  },
  {
    edv: '1407003',
    name: 'Ortsgruppe Uhingen',
  },
  {
    edv: '1407006',
    name: 'Ortsgruppe Holzheim',
  },
  {
    edv: '1407007',
    name: 'Ortsgruppe Bad Boll',
  },
  {
    edv: '1407009',
    name: 'Ortsgruppe Donzdorf',
  },
  {
    edv: '1407010',
    name: 'Ortsgruppe Kuchen',
  },
  {
    edv: '1407011',
    name: 'Ortsgruppe Wiesensteig',
  },
  {
    edv: '1407012',
    name: 'Ortsgruppe Gruibingen',
  },
  {
    edv: '1407013',
    name: 'Ortsgruppe Geislingen/St.',
  },
  {
    edv: '1407014',
    name: 'Ortsgruppe Eislingen/Fils',
  },
  {
    edv: '1407016',
    name: 'Ortsgruppe Süßen',
  },
  {
    edv: '1407018',
    name: 'Ortsgruppe Göppingen-Faurndau',
  },
  {
    edv: '1408000',
    name: 'Bezirk Glems-Schönbuch e.V.',
  },
  {
    edv: '1408001',
    name: 'Ortsgruppe Böblingen',
  },
  {
    edv: '1408003',
    name: 'Ortsgruppe Herrenberg',
  },
  {
    edv: '1408005',
    name: 'Ortsgruppe Holzgerlingen',
  },
  {
    edv: '1408006',
    name: 'Ortsgruppe Leonberg',
  },
  {
    edv: '1408008',
    name: 'Ortsgruppe Sindelfingen',
  },
  {
    edv: '1408011',
    name: 'Ortsgruppe Weil der Stadt',
  },
  {
    edv: '1408012',
    name: 'Ortsgruppe Waldenbuch/Steinenbronn',
  },
  {
    edv: '1408013',
    name: 'Ortsgruppe Weil im Schönbuch',
  },
  {
    edv: '1409000',
    name: 'Bezirk Ostalb',
  },
  {
    edv: '1409001',
    name: 'Ortsgruppe Aalen',
  },
  {
    edv: '1409003',
    name: 'Ortsgruppe Gschwend',
  },
  {
    edv: '1409004',
    name: 'Ortsgruppe Bopfingen',
  },
  {
    edv: '1409005',
    name: 'Ortsgruppe Ellwangen/Jagst',
  },
  {
    edv: '1409006',
    name: 'Ortsgruppe Schwäbisch-Gmünd',
  },
  {
    edv: '1409008',
    name: 'Ortsgruppe Wasseralfingen',
  },
  {
    edv: '1409009',
    name: 'Ortsgruppe Westhausen',
  },
  {
    edv: '1409010',
    name: 'Ortsgruppe Trochtelfingen',
  },
  {
    edv: '1409011',
    name: 'Ortsgruppe Pfahlheim',
  },
  {
    edv: '1409012',
    name: 'Ortsgruppe Schechingen-Leinzell',
  },
  {
    edv: '1410000',
    name: 'Bezirk Schwäbisch Hall',
  },
  {
    edv: '1410001',
    name: 'Ortsgruppe Crailsheim',
  },
  {
    edv: '1410002',
    name: 'Ortsgruppe Gaildorf',
  },
  {
    edv: '1410004',
    name: 'Ortsgruppe Mainhardt',
  },
  {
    edv: '1410005',
    name: 'Ortsgruppe Blaufelden',
  },
  {
    edv: '1410006',
    name: 'Ortsgruppe Schwäbisch Hall',
  },
  {
    edv: '1410007',
    name: 'Ortsgruppe Gerabronn',
  },
  {
    edv: '1410008',
    name: 'Ortsgruppe Rot am See',
  },
  {
    edv: '1411000',
    name: 'Bezirk Reutlingen',
  },
  {
    edv: '1411001',
    name: 'Ortsgruppe Reutlingen',
  },
  {
    edv: '1411002',
    name: 'Ortsgruppe Dettingen',
  },
  {
    edv: '1411003',
    name: 'Ortsgruppe Eningen',
  },
  {
    edv: '1411004',
    name: 'Ortsgruppe Metzingen',
  },
  {
    edv: '1411005',
    name: 'Ortsgruppe Pfullingen',
  },
  {
    edv: '1411006',
    name: 'Ortsgruppe Sonnenbühl',
  },
  {
    edv: '1411007',
    name: 'Ortsgruppe Lichtenstein',
  },
  {
    edv: '1411008',
    name: 'Ortsgruppe Bad Urach',
  },
  {
    edv: '1411010',
    name: 'Ortsgruppe Münsingen',
  },
  {
    edv: '1411011',
    name: 'Ortsgruppe Wannweil',
  },
  {
    edv: '1411012',
    name: 'Ortsgruppe Gomadingen',
  },
  {
    edv: '1411013',
    name: 'Ortsgruppe Zwiefalten',
  },
  {
    edv: '1412000',
    name: 'Bezirk Esslingen',
  },
  {
    edv: '1412001',
    name: 'Ortsgruppe Neuffen/Beuren',
  },
  {
    edv: '1412003',
    name: 'Ortsgruppe Kirchheim/Teck',
  },
  {
    edv: '1412004',
    name: 'Ortsgruppe Esslingen',
  },
  {
    edv: '1412005',
    name: 'Ortsgruppe Weilheim / Teck',
  },
  {
    edv: '1412006',
    name: 'Ortsgruppe Wendlingen',
  },
  {
    edv: '1412007',
    name: 'Ortsgruppe Nürtingen',
  },
  {
    edv: '1412010',
    name: 'Ortsgruppe Berkheim',
  },
  {
    edv: '1412011',
    name: 'Ortsgruppe Altbach',
  },
  {
    edv: '1412012',
    name: 'Ortsgruppe Bernhausen',
  },
  {
    edv: '1412014',
    name: 'Ortsgruppe Wernau',
  },
  {
    edv: '1412017',
    name: 'Ortsgruppe Aichtal',
  },
  {
    edv: '1412018',
    name: 'Ortsgruppe Ostfildern-Denkendorf',
  },
  {
    edv: '1413000',
    name: 'Bezirk Freudenstadt',
  },
  {
    edv: '1413001',
    name: 'Ortsgruppe Alpirsbach',
  },
  {
    edv: '1413004',
    name: 'Ortsgruppe Freudenstadt',
  },
  {
    edv: '1413005',
    name: 'Ortsgruppe Lossburg-Rodt',
  },
  {
    edv: '1413006',
    name: 'Ortsgruppe Klosterreichenbach',
  },
  {
    edv: '1413007',
    name: 'Ortsgruppe Pfalzgrafenweiler',
  },
  {
    edv: '1413008',
    name: 'Ortsgruppe Horb-Altheim',
  },
  {
    edv: '1414000',
    name: 'Bezirk Calw',
  },
  {
    edv: '1414002',
    name: 'Ortsgruppe Althengstett',
  },
  {
    edv: '1414005',
    name: 'Ortsgruppe Nagold',
  },
  {
    edv: '1414008',
    name: 'Ortsgruppe Walddorf',
  },
  {
    edv: '1414009',
    name: 'Ortsgruppe Neuhengstett',
  },
  {
    edv: '1415000',
    name: 'Bezirk Neckar-Donau',
  },
  {
    edv: '1415003',
    name: 'Ortsgruppe Dornhan-Sulz',
  },
  {
    edv: '1415007',
    name: 'Ortsgruppe Rottweil',
  },
  {
    edv: '1415008',
    name: 'Ortsgruppe Schramberg',
  },
  {
    edv: '1415010',
    name: 'Ortsgruppe Spaichingen-Aldingen',
  },
  {
    edv: '1415015',
    name: 'Ortsgruppe Trossingen',
  },
  {
    edv: '1415016',
    name: 'Ortsgruppe Tuttlingen',
  },
  {
    edv: '1416000',
    name: 'Bezirk Tübingen',
  },
  {
    edv: '1416001',
    name: 'Ortsgruppe Tübingen',
  },
  {
    edv: '1416003',
    name: 'Ortsgruppe Mössingen',
  },
  {
    edv: '1416004',
    name: 'Ortsgruppe Rottenburg',
  },
  {
    edv: '1416005',
    name: 'Ortsgruppe Kirchentellinsfurt',
  },
  {
    edv: '1416010',
    name: 'Ortsgruppe Dettenhausen',
  },
  {
    edv: '1417000',
    name: 'Bezirk Rems-Murr e.V.',
  },
  {
    edv: '1417001',
    name: 'Ortsgruppe Bittenfeld',
  },
  {
    edv: '1417002',
    name: 'Ortsgruppe Remshalden-Weinstadt',
  },
  {
    edv: '1417003',
    name: 'Ortsgruppe Backnang',
  },
  {
    edv: '1417004',
    name: 'Ortsgruppe Korb',
  },
  {
    edv: '1417005',
    name: 'Ortsgruppe Fellbach',
  },
  {
    edv: '1417006',
    name: 'Ortsgruppe Schorndorf',
  },
  {
    edv: '1417008',
    name: 'Ortsgruppe Waiblingen',
  },
  {
    edv: '1417009',
    name: 'Ortsgruppe Welzheim-Ebnisee',
  },
  {
    edv: '1417013',
    name: 'Ortsgruppe Kernen im Remstal',
  },
  {
    edv: '1418000',
    name: 'Bezirk Stuttgart',
  },
  {
    edv: '1418001',
    name: 'Ortsgruppe Feuerbach',
  },
  {
    edv: '1418002',
    name: 'Ortsgruppe Neckarvororte',
  },
  {
    edv: '1418003',
    name: 'Ortsgruppe Stuttgart-Süd-West',
  },
  {
    edv: '1418004',
    name: 'Ortsgruppe Stuttgart-Ost',
  },
  {
    edv: '1418005',
    name: 'Ortsgruppe Bad Cannstatt',
  },
  {
    edv: '1418006',
    name: 'Ortsgruppe Filder',
  },
  {
    edv: '1419000',
    name: 'Bezirk Tauber',
  },
  {
    edv: '1419001',
    name: 'Ortsgruppe Weikersheim',
  },
  {
    edv: '1419002',
    name: 'Ortsgruppe Bad Mergentheim',
  },
  {
    edv: '1419003',
    name: 'Ortsgruppe Niederstetten',
  },
  {
    edv: '1419004',
    name: 'Ortsgruppe Creglingen',
  },
  {
    edv: '1419005',
    name: 'Ortsgruppe Wachbach',
  },
  {
    edv: '1420000',
    name: 'Bezirk Heilbronn',
  },
  {
    edv: '1420001',
    name: 'Ortsgruppe Bad Friedrichshall',
  },
  {
    edv: '1420002',
    name: 'Ortsgruppe Bad Rappenau',
  },
  {
    edv: '1420005',
    name: 'Ortsgruppe Gundelsheim',
  },
  {
    edv: '1420006',
    name: 'Ortsgruppe Heilbronn',
  },
  {
    edv: '1420007',
    name: 'Ortsgruppe Ilsfeld',
  },
  {
    edv: '1420010',
    name: 'Ortsgruppe Lauffen/Neckar',
  },
  {
    edv: '1420011',
    name: 'Ortsgruppe Leingarten',
  },
  {
    edv: '1420013',
    name: 'Ortsgruppe Möckmühl',
  },
  {
    edv: '1420014',
    name: 'Ortsgruppe Neckarsulm',
  },
  {
    edv: '1420015',
    name: 'Ortsgruppe Nordheim',
  },
  {
    edv: '1420016',
    name: 'Ortsgruppe Oedheim',
  },
  {
    edv: '1420019',
    name: 'Ortsgruppe Weinsberg',
  },
  {
    edv: '1420021',
    name: 'Ortsgruppe Untergruppenbach',
  },
  {
    edv: '1420026',
    name: 'Ortsgruppe Gemmingen',
  },
  {
    edv: '1421000',
    name: 'Bezirk Ravensburg',
  },
  {
    edv: '1421001',
    name: 'Ortsgruppe Altshausen',
  },
  {
    edv: '1421003',
    name: 'Stützpunkt Bad Waldsee',
  },
  {
    edv: '1421004',
    name: 'Ortsgruppe Bad Wurzach',
  },
  {
    edv: '1421005',
    name: 'Ortsgruppe Bodnegg-Obereisenbach',
  },
  {
    edv: '1421007',
    name: 'Ortsgruppe Kisslegg im Allgäu',
  },
  {
    edv: '1421008',
    name: 'Ortsgruppe Leutkirch',
  },
  {
    edv: '1421010',
    name: 'Ortsgruppe Ravensburg',
  },
  {
    edv: '1421012',
    name: 'Ortsgruppe Wangen im Allgäu',
  },
  {
    edv: '1421013',
    name: 'Ortsgruppe Weingarten',
  },
  {
    edv: '1421015',
    name: 'Ortsgruppe Beuren',
  },
  {
    edv: '1421016',
    name: 'Ortsgruppe Baienfurt',
  },
  {
    edv: '1421017',
    name: 'Ortsgruppe Obere Schussen',
  },
  {
    edv: '1422000',
    name: 'Bezirk Zollernalb',
  },
  {
    edv: '1422009',
    name: 'Ortsgruppe Ebingen',
  },
  {
    edv: '1422010',
    name: 'Ortsgruppe Messstetten',
  },
  {
    edv: '1422011',
    name: 'Ortsgruppe Stetten a.k.M.',
  },
  {
    edv: '1422012',
    name: 'Ortsgruppe Tailfingen',
  },
  {
    edv: '1422013',
    name: 'Ortsgruppe Winterlingen',
  },
  {
    edv: '1422014',
    name: 'Ortsgruppe Obernheim',
  },
  {
    edv: '1422015',
    name: 'Ortsgruppe Oberes Schlichemtal',
  },
  {
    edv: '1422001',
    name: 'Ortsgruppe Burladingen',
  },
  {
    edv: '1422002',
    name: 'Ortsgruppe Hechingen',
  },
  {
    edv: '1422003',
    name: 'Ortsgruppe Engstlatt-Bisingen',
  },
  {
    edv: '1422005',
    name: 'Ortsgruppe Streichen',
  },
  {
    edv: '1422006',
    name: 'Ortsgruppe Haigerloch',
  },
  {
    edv: '1422007',
    name: 'Ortsgruppe Rangendingen',
  },
  {
    edv: '1422008',
    name: 'Ortsgruppe Jungingen',
  },
  {
    edv: '1700000',
    name: 'Landesverband Brandenburg e.V.',
  },
  {
    edv: '1700100',
    name: 'Kreisverband Barnim e.V.',
  },
  {
    edv: '1700200',
    name: 'Kreisverband Dahme-Spreewald e.V.',
  },
  {
    edv: '1700501',
    name: 'Ortsverband Hennickendorf e.V.',
  },
  {
    edv: '1700601',
    name: 'Ortsgruppe Hennigsdorf e.V.',
  },
  {
    edv: '1700602',
    name: 'Ortsgruppe Oranienburg e.V.',
  },
  {
    edv: '1700800',
    name: 'Kreisverband Oder-Spree e.V.',
  },
  {
    edv: '1701001',
    name: 'Ortsgruppe Borkheide e.V.',
  },
  {
    edv: '1701002',
    name: 'Ortsgruppe Potsdam e.V.',
  },
  {
    edv: '1701301',
    name: 'Stadtverband Luckenwalde e.V.',
  },
  {
    edv: '1701302',
    name: 'Stadtverband Ludwigsfelde-Zossen e.V.',
  },
  {
    edv: '1701400',
    name: 'Kreisverband Uckermark e.V.',
  },
  {
    edv: '1702000',
    name: 'Stadtverband Cottbus e.V.',
  },
  {
    edv: '1702100',
    name: 'Stadtverband Brandenburg e.V.',
  },
  {
    edv: '1700301',
    name: 'Ortsgruppe Bad Liebenwerda e.V.',
  },
  {
    edv: '1700300',
    name: 'Kreisverband Elbe-Elster e.V.',
  },
  {
    edv: '1703001',
    name: 'Ortsgruppe Oderland e.V.',
  },
  {
    edv: '17000001',
    name: 'Stützpunkt SEG Werder',
  },
  {
    edv: '1701003',
    name: 'Ortsgruppe Teltow Kleinmachnow Stahnsdorf e.V.',
  },
  {
    edv: '1700402',
    name: 'Ortsgruppe Falkensee e.V.',
  },
  {
    edv: '1700102',
    name: 'Ortsgruppe Oberbarnim e.V.',
  },
  {
    edv: '1700403',
    name: 'Ortsgruppe Nauen e.V.',
  },
  {
    edv: '1700103',
    name: 'Ortsgruppe Bernau',
  },
  {
    edv: '1800000',
    name: 'Landesverband Mecklenburg-Vorpommern e.V.',
  },
  {
    edv: '1801001',
    name: 'Ortsgruppe Boltenhagen e.V.',
  },
  {
    edv: '1802000',
    name: 'Bezirk Wismar e.V.',
  },
  {
    edv: '1802001',
    name: 'Ortsgruppe Warin e.V.',
  },
  {
    edv: '1803001',
    name: 'Ortsgruppe Bad Doberan e.V.',
  },
  {
    edv: '1804000',
    name: 'Bezirk Rostock e.V.',
  },
  {
    edv: '1804001',
    name: 'Ortsgruppe Markgrafenheide e.V.',
  },
  {
    edv: '1804002',
    name: 'Ortsgruppe Kühlungsborn e.V.',
  },
  {
    edv: '1804003',
    name: 'Ortsgruppe Laage-Kronskamp e.V.',
  },
  {
    edv: '1805001',
    name: 'Ortsgruppe Grimmen e.V.',
  },
  {
    edv: '1806002',
    name: 'Ortsgruppe Stralsund e.V.',
  },
  {
    edv: '1807001',
    name: 'Ortsgruppe Binz e.V.',
  },
  {
    edv: '1807002',
    name: 'Ortsgruppe Bergen/Rügen e.V.',
  },
  {
    edv: '1807003',
    name: 'Ortsgruppe Suhrendorf e.V.',
  },
  {
    edv: '1807004',
    name: 'Ortsgruppe Samtens e.V.',
  },
  {
    edv: '1808001',
    name: 'Ortsgruppe Greifswald e.V.',
  },
  {
    edv: '1809001',
    name: 'Ortsgruppe Anklam e.V.',
  },
  {
    edv: '1810001',
    name: 'Ortsgruppe Kölpinsee e.V.',
  },
  {
    edv: '1810003',
    name: 'Ortsgruppe Insel Usedom/Nord e.V.',
  },
  {
    edv: '1826001',
    name: 'Ortsverband Schwerin e.V.',
  },
  {
    edv: '1827001',
    name: 'Ortsgruppe Zarrentin e.V.',
  },
  {
    edv: '1830001',
    name: 'Ortsgruppe Graal Müritz e.V.',
  },
  {
    edv: '1831000',
    name: 'Ortsgruppe Ribnitz-Damgarten e.V.',
  },
  {
    edv: '1831001',
    name: 'Ortsgruppe Fischland e.V.',
  },
  {
    edv: '1831003',
    name: 'Ortsgruppe Zingst-Barth e.V.',
  },
  {
    edv: '1831004',
    name: 'Ortsgruppe Prerow e.V.',
  },
  {
    edv: '1809003',
    name: 'Ortsgruppe Peene',
  },
  {
    edv: '1831005',
    name: 'Ortsgruppe Pramort e.V.',
  },
  {
    edv: '1808002',
    name: 'Ortsgruppe Mönchgut e.V.',
  },
  {
    edv: '1840000',
    name: 'Ortsgruppe Neubrandenburg e.V.',
  },
  {
    edv: '1802002',
    name: 'Ortsgruppe Rerik e.V.',
  },
  {
    edv: '1814003',
    name: 'Ortsgruppe Strelitz e.V.',
  },
  {
    edv: '1807006',
    name: 'Ortsgruppe Baabe e.V.',
  },
  {
    edv: '1807007',
    name: 'Ortsgruppe Ostseebad Sellin e.V.',
  },
  {
    edv: '1900000',
    name: 'Landesverband Sachsen e.V.',
  },
  {
    edv: '1903002',
    name: 'Ortsgruppe Heidenau e.V.',
  },
  {
    edv: '1903000',
    name: 'Bezirk Obere Elbe e.V.',
  },
  {
    edv: '1904000',
    name: 'Bezirk Dresden e.V.',
  },
  {
    edv: '1904005',
    name: 'Ortsgruppe Oberwartha e.V.',
  },
  {
    edv: '1906000',
    name: 'Bezirk Niederes Elbtal e.V.',
  },
  {
    edv: '1906003',
    name: 'Ortsgruppe Meissen',
  },
  {
    edv: '1908000',
    name: 'Bezirk Zittau e.V.',
  },
  {
    edv: '1908001',
    name: 'Stadtverband Zittau',
  },
  {
    edv: '1908002',
    name: 'Ortsgruppe Großschönau',
  },
  {
    edv: '1908003',
    name: 'Ortsgruppe Bertsdorf-Hörnitz',
  },
  {
    edv: '1908004',
    name: 'Ortsgruppe Ebersbach-Neugersdorf',
  },
  {
    edv: '1908005',
    name: 'Ortsgruppe Herrnhut',
  },
  {
    edv: '1908006',
    name: 'Ortsgruppe Leutersdorf',
  },
  {
    edv: '1908007',
    name: 'Ortsgruppe Mittelherwigsdorf',
  },
  {
    edv: '1908008',
    name: 'Ortsgruppe Neusalza-Spremberg',
  },
  {
    edv: '1908009',
    name: 'Ortsgruppe Oderwitz',
  },
  {
    edv: '1908010',
    name: 'Ortsgruppe Olbersdorf',
  },
  {
    edv: '1908011',
    name: 'Ortsgruppe Seifhennersdorf',
  },
  {
    edv: '1910001',
    name: 'Ortsverband Zwickau e.V.',
  },
  {
    edv: '1911002',
    name: 'Bezirk Bad Schlema e.V.',
  },
  {
    edv: '1911003',
    name: 'Ortsgruppe Aue',
  },
  {
    edv: '1911004',
    name: 'Ortsgruppe Schwarzenberg',
  },
  {
    edv: '1911005',
    name: 'Ortsgruppe Schneeberg-Wolfgangmaßen',
  },
  {
    edv: '1912000',
    name: 'Bezirk Görlitz e.V.',
  },
  {
    edv: '1913000',
    name: 'Bezirk Mittelsachsen - Sachsenburg 1990 e.V.',
  },
  {
    edv: '1914000',
    name: 'Ortsgruppe Delitzsch e.V.',
  },
  {
    edv: '1915000',
    name: 'Ortsgruppe Fraureuth e.V.',
  },
  {
    edv: '1918000',
    name: 'Bezirk Bautzen e.V.',
  },
  {
    edv: '1919000',
    name: 'Leipzig e.V.',
  },
  {
    edv: '1921000',
    name: 'Ortsgruppe Strehla e.V.',
  },
  {
    edv: '1922000',
    name: 'Ortsgruppe Löbau e.V.',
  },
  {
    edv: '1924000',
    name: 'Ortsgruppe Naunhof e.V.',
  },
  {
    edv: '1925000',
    name: 'Ortsgruppe Gröditz e.V.',
  },
  {
    edv: '1926000',
    name: 'Ortsgruppe Pausa e.V.',
  },
  {
    edv: '1928000',
    name: 'Bezirk Weisswasser e.V.',
  },
  {
    edv: '1929000',
    name: 'Ortsgruppe Glauchau e.V.',
  },
  {
    edv: '1927000',
    name: 'Ortsgruppe Chemnitz e.V.',
  },
  {
    edv: '1930000',
    name: 'Ortsgruppe Parthenaue e.V.',
  },
  {
    edv: '1932000',
    name: 'Bezirk Mittleres Erzgebirge',
  },
  {
    edv: '2000000',
    name: 'Landesverband Sachsen-Anhalt e.V.',
  },
  {
    edv: '2001000',
    name: 'Ortsgruppe Halberstadt e.V.',
  },
  {
    edv: '2001001',
    name: 'Ortsgruppe Wernigerode e.V.',
  },
  {
    edv: '2001002',
    name: 'Ortsgruppe Rübeland e.V.',
  },
  {
    edv: '2001003',
    name: 'Ortsgruppe Benneckenstein e.V.',
  },
  {
    edv: '2002000',
    name: 'Ortsgruppe Magdeburg e.V.',
  },
  {
    edv: '2002001',
    name: 'Ortsgruppe Zerbst/Anhalt e.V.',
  },
  {
    edv: '2002002',
    name: 'Ortsgruppe Tangermünde e.V.',
  },
  {
    edv: '2002005',
    name: 'Ortsgruppe Salzwedel e.V.',
  },
  {
    edv: '2003000',
    name: 'Ortsgruppe Genthin e.V.',
  },
  {
    edv: '2004000',
    name: 'Halle-Saalekreis e.V.',
  },
  {
    edv: '2004001',
    name: 'Ortsgruppe Aschersleben-Stassfurt e.V.',
  },
  {
    edv: '2004002',
    name: 'Ortsgruppe Zeitz e.V.',
  },
  {
    edv: '2004003',
    name: 'Ortsgruppe Leuna-Merseburg e.V.',
  },
  {
    edv: '2004004',
    name: 'Ortsgruppe Geiseltalsee e.V.',
  },
  {
    edv: '2004005',
    name: 'Ortsgruppe Weissenf.-Hohenmölsen e.V.',
  },
  {
    edv: '2004006',
    name: 'Ortsgruppe Wittenberg e.V.',
  },
  {
    edv: '2004008',
    name: 'Ortsgruppe Saale-Unstrut e.V.',
  },
  {
    edv: '2005000',
    name: 'Ortsgruppe Hettstedt e.V.',
  },
  {
    edv: '2005002',
    name: 'Ortsgruppe Thale e.V.',
  },
  {
    edv: '2005003',
    name: 'Ortsgruppe Harzgerode e.V.',
  },
  {
    edv: '2005004',
    name: 'Ortsgruppe Eisleben/Mansfelder Seekreis e.V.',
  },
  {
    edv: '2005005',
    name: 'Ortsgruppe Kyffhäuser e.V.',
  },
  {
    edv: '2005006',
    name: 'Ortsgruppe Coswig e.V.',
  },
  {
    edv: '2004009',
    name: 'Ortsgruppe Bernburg/Saale e.V.',
  },
  {
    edv: '2002006',
    name: 'Ortsgruppe Bitterfeld-Wolfen e.V.',
  },
  {
    edv: '2004010',
    name: 'Ortsgruppe Saale-Elster-Aue e.V.',
  },
  {
    edv: '2002007',
    name: 'Ortsgruppe Dähre e.V.',
  },
  {
    edv: '2002010',
    name: 'Ortsgruppe Diesdorf e.V.',
  },
  {
    edv: '2004011',
    name: 'Ortsgruppe Götschetal',
  },
  {
    edv: '2002011',
    name: 'Ortsgruppe Packebusch e.V.',
  },
  {
    edv: '2002012',
    name: 'Ortsgruppe Beetzendorf',
  },
  {
    edv: '2100000',
    name: 'Landesverband Thüringen e.V.',
  },
  {
    edv: '2101001',
    name: 'Ortsgruppe Gotha e.V.',
  },
  {
    edv: '2101002',
    name: 'Ortsgruppe Eisenach e.V.',
  },
  {
    edv: '2101003',
    name: 'Ortsgruppe Gerstungen e.V.',
  },
  {
    edv: '2101004',
    name: 'Stadtverband Friedrichroda / Waltershausen e.V.',
  },
  {
    edv: '2102001',
    name: 'Ortsgruppe Berlstedt e.V.',
  },
  {
    edv: '2102002',
    name: 'Ortsgruppe Weimar e.V.',
  },
  {
    edv: '2102004',
    name: 'Stadtverband Erfurt e.V.',
  },
  {
    edv: '2104001',
    name: 'Ortsgruppe Ronneburg e.V.',
  },
  {
    edv: '2106001',
    name: 'Ortsgruppe Heiligenstadt e.V.',
  },
  {
    edv: '2107001',
    name: 'Ortsgruppe Jena e.V.',
  },
  {
    edv: '2107002',
    name: 'Ortsgruppe Sömmerda e.V.',
  },
  {
    edv: '2107003',
    name: 'Ortsgruppe Kahla e.V.',
  },
  {
    edv: '2108001',
    name: 'Ortsgruppe Meiningen e.V.',
  },
  {
    edv: '2110001',
    name: 'Stadtverband Saalfeld/Saale e.V.',
  },
  {
    edv: '2101005',
    name: 'Ortsgruppe Leinefelde-Worbis e.V.',
  },
  {
    edv: '1602000',
    name: 'Landesverband Sonstiges',
  },
  {
    edv: '1602005',
    name: 'Baden Württemberg',
  },
  {
    edv: '1602001',
    name: 'Interessengemeinschaft DLRG Mitteldeutschland',
  },
  {
    edv: '1602003',
    name: 'Präsidium Bundesverband für Schwimmausbildung',
  },
  {
    edv: '1601100',
    name: 'Ortsgruppe Muster',
  },
  {
    edv: '1602007',
    name: 'Kreisverband Knuffingen',
  },
  {
    edv: '1602004',
    name: 'TV-Team',
  },
  {
    edv: '1602006',
    name: 'ilseurope',
  },
  {
    edv: '1602009',
    name: 'Kreisverband Landkreis Groß-Gerau',
  },
  {
    edv: '1602012',
    name: 'VK Team Foto',
  },
  {
    edv: '1602014',
    name: 'Kreisverband Landkreis Rhein-Hunsrück',
  },
  {
    edv: '1602020',
    name: 'Präsidium VdRBw',
  },
  {
    edv: '1605000',
    name: 'Gruppe Reservistenverband',
  },
  {
    edv: '1606000',
    name: 'Gruppe Leitung Ausbildung Präsidium',
  },
  {
    edv: '1604000',
    name: 'Gruppe Bundeswehr',
  },
  {
    edv: '1604001',
    name: 'Gruppe Streitkräfteamt',
  },
  {
    edv: '1602030',
    name: 'Stiftung Wassersicherheit',
  },
  {
    edv: '1602018',
    name: 'Ortsgruppe App-Demonstration',
  },
  {
    edv: '1602022',
    name: 'Bezirk IuK',
  },
  {
    edv: '1602019',
    name: 'Ortsgruppe IuK',
  },
]

const importGliederungen: Seeder = async (prisma: PrismaClient) => {
  const { count } = await prisma.gliederung.createMany({
    data: gliederungen,
    skipDuplicates: true,
  })
  if (count === 0) return

  await logActivity({
    type: 'CREATE',
    subjectType: 'gliederung',
    description: 'Gliederungen eingelesen',
  })
}

export default importGliederungen
