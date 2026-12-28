/** Täielik eestikeelne tõlkekavand. Ainult testimiseks; väljalaskeks kinnitamata. */
export const estonianLegalTranslationDraftTestOnly = {
  privacyPolicy: String.raw`Patternly privaatsuspoliitika

Jõustumise aeg: {{privacy.effectiveDate}}. Versioon {{documentVersion}}. Käesolev poliitika selgitab, kuidas {{privacy.controllerLegalName}}, {{privacy.controllerBusinessForm}}, aadressil {{privacy.controllerAddress}} (vastutav töötleja), töötleb Patternlys isikuandmeid.

1. Vastutav töötleja ja kontakt

Vastutav töötleja: {{privacy.controllerLegalName}}, {{privacy.controllerBusinessForm}}, {{privacy.controllerAddress}}. Privaatsuskontakt: {{privacy.privacyEmail}}; telefon: {{privacy.controllerPhone}}. {{privacy.dpoContact}}.

2. Kohaldamisala ja vanusepiirang

Poliitika hõlmab mobiilirakendust, kontot ja sünkroonimisteenuseid, Patternly veebisaiti ning toe ja sisust teatamise kanaleid. Kontota külalisena õppimine võib olla kättesaadav ka noorematele kasutajatele. Konto iseseisev loomine ja pilvesünkroonimine on lubatud vähemalt 18-aastastele; Patternly ei paku vanema või eestkostja nõusoleku andmise võimalust. Patternly veebisait ei kasuta analüütika- ega reklaamiküpsiseid. Majutusteenuse pakkuja töötleb päringute tehnilisi andmeid, näiteks IP-aadressi, et lehti edastada ja kaitsta. Kui konto kustutamise leht on saadaval, logid seal sisse (e-posti aadressi ja parooliga, Google’iga või, kui seda pakutakse, Apple’iga), ilma et brauser sisselogimist meelde jätaks; brauserisse salvestatakse üks tehniline kirje, mis jääb sinna kuni kustutamise lõpuni.

3. Seadmesse salvestatavad andmed

Külalisena või kontoga kasutamisel võidakse seadmesse salvestada paigalduse tunnus, kohaliku andmestiku tunnus, valitud õpitee, eesmärgid, seaded, õppeseansid, vastused, tulemused, kordamisjärjekord, taastamise olek, teavituste ajakava ja sisuteadete saatmata teadete järjekord. Kohalikud meeldetuletused ajastatakse seadmes; Patternly ei registreeri praegu serveri tõuketeavituste tokenit.

Kohalikke õpiandmeid kaitsevad Patternly kasutatavad seadme salvestusruumi turvakontrollid. Ainult seadmesse jäävaid andmeid vastutavale töötlejale ei saadeta, välja arvatud juhul, kui lood konto ja sünkroonid lubatud kirje, saadad teate või kasutad muud võrgufunktsiooni.

4. Konto- ja autentimisandmed

Konto puhul töötleb Patternly Firebase’i ja Patternly kasutajatunnuseid, e-posti aadressi, kinnitamise olekut, autentimisteenuse pakkujat ning turvasündmuste ajatemplid, et kontot luua ja kaitsta, päringuid autentida, toetatud andmeid sünkroonida, juurdepääsu taastada ja väärkasutust ennetada. Õiguslikud alused on teenuslepingu täitmine ja vastutava töötleja õigustatud huvi tagada teenuse turvalisus; kirjete suhtes, mida tuleb säilitada, kohaldatakse seadusest tulenevaid kohustusi. E-posti aadressi esitamine on vabatahtlik, kuid ilma selleta ei saa sa kontot luua ega sünkroonimist kasutada; ilma kontota saad endiselt külalisena õppida.

Google ja Firebase töötlevad autentimis- ja seadme tõendamise andmeid enda tingimuste alusel. Kui Apple’iga sisselogimine muutub kättesaadavaks iOS-i hilisemas versioonis ja valid selle meetodi, võib Apple samuti töödelda autentimisandmeid enda tingimuste alusel. Isikuandmete kaitse üldmääruse (GDPR) artikli 14 tähenduses võivad need teenusepakkujad olla allikad, kellelt Patternly saab identiteedi- ja teenusepakkuja tunnuseid, tagastamise korral e-posti aadressi ja nime ning seadme tõendamise või turvasignaale. Kui valid Apple’iga sisselogimise, küsib Patternly e-posti ja nime õigusi ning piirab nende kasutamist autentimiseks ja konto haldamiseks tagastatud väljadega.

5. Õppimise ja sünkroonimise andmed

Kui sünkroonimine on lubatud, saadab Patternly taustateenusele valitud õpitee ja lõpetatud õpikirjed, näiteks seansside kokkuvõtted, tulemused, vastused, kordamise oleku, versioonid, ajatemplid ning seadme või andmestiku tunnused. Aktiivseid mustandeid, taimereid, eelistusi ja teavituste seadeid ei sünkroonita. Eesmärk ja õiguslik alus on konto sünkroonimisteenuse osutamine ja selle terviklikkuse säilitamine.

Õppimise edenemist säilitatakse konto olemasolu ajal ning see eemaldatakse konto kustutamise käigus, arvestades allpool kirjeldatud piiratud kustutamistõendeid. Lõpetatud sünkroonimistoimingute metaandmeid säilitatakse pärast lõpetamist {{privacy.completedSyncOperationRetentionDays}} päeva.

6. Sisuteated ja suhtlus

Sisuteade võib sisaldada kategooriat, valikulist vabas vormis kirjeldust, juhuslikku esitamise tunnust, sisu ja paketi tunnuseid, vaadet, keelt, rakenduse järku, platvormi, aega ning App Checki või seadme tõendamise tokenit. Sisuteate vorm ei lisa kontot ega kontaktmeili. Vabas vormis kirjeldus võib siiski sisaldada isikuandmeid. Server saab ühenduse IP-aadressi ja muudab selle ühesuunaliseks piirangutunnuseks, mida kasutatakse ainult korduvate teadete piiramiseks. Ära lisa paroole ega tarbetuid tundlikke andmeid.

Teateid töödeldakse sisu parandamiseks ja sisuteadete kanali kaitsmiseks. Õiguslik alus on vastutava töötleja õigustatud huvi GDPR-i artikli 6 lõike 1 punkti f alusel hoida sisu täpne ja kaitsta sisuteadete kanalit; võid esitada sellele töötlemisele GDPR-i artikli 21 alusel vastuväite. Kõiki sisuteateid säilitatakse alates nende saamisest {{privacy.contentReportRetentionDays}} päeva. Ühesuunalist IP-tunnust kasutatakse selleks, et piirata, mitu teadet saab saata {{privacy.reportRateLimitIdentifierRetentionSeconds}} sekundi (ühe tunni) jooksul. Iga uus vastu võetud teade, mis ei ole duplikaat, määrab tunnuse aeguma {{privacy.reportRateLimitIdentifierRetentionSeconds}} sekundit pärast teate kättesaamist. Aegunud kirjed eemaldatakse automaatselt, mis võib toimuda viivitusega. Kohapeal vastu võetud teade eemaldatakse pärast seda, kui server kinnitab selle kättesaamist. Kohalikus järjekorras olev kinnitamata teade eemaldatakse automaatselt {{privacy.localReportOutboxRetentionDays}} päeva pärast.

7. Turvalisus ja tehnilised andmed

Patternly kasutab kontode kaitsmiseks, rikete uurimiseks ja väärkasutuse ennetamiseks autentimistokeneid, App Checki või seadme tõendamise signaale, päringute metaandmeid, võrgu- või e-posti andmete räsimisel saadud piirangutunnuseid, tegevuslogisid ja turvasündmuste kirjeid. Patternly ei kasuta reklaami- ega rakendusteülest jälgimistarkvara, üldotstarbelist välist tootepõhise analüütika tarkvara ega välist krahhide raporteerimise tarkvara. Kui tellimust pakutakse, töötleb RevenueCat ostuajalugu tellimuse haldamiseks ja annab vastutavale töötlejale tellimuste koondstatistikat, nagu on kirjeldatud jaotises 8.

Tegevuslogisid säilitatakse {{privacy.operationalLogRetentionDays}} päeva ja turvalogisid {{privacy.securityLogRetentionDays}} päeva. Patternly eemaldab tootmiskeskkonna logidest autentimisandmed ja päringute sisu. See versioon ei loo ega kopeeri enam konto taastamiskoode. Varasema versiooni kopeeritud kood võib jääda süsteemi lõikelauale. Kui selle puhastusmarker on alles, püüab Patternly sobiva koodi kustutada salvestatud aegumisajal, {{privacy.clipboardRecoveryCodeRetentionMinutes}} minutit pärast kopeerimist, kui operatsioonisüsteem seda võimaldab. Hiljem kopeeritud sisu ei eemaldata; see ei taga iga ajaloolise koopia kustutamist.

8. Volitatud töötlejad, saajad ja edastused

Patternly kasutab volitatud töötlejatena järgmisi teenuseosutajaid: {{privacy.activeCloudProcessors}}. Tehingulisi e-kirju saadetakse teenuse {{privacy.emailDeliveryProvider}} kaudu. Patternly andmebaasi ja taustateenuse majutuspiirkond: {{privacy.hostingRegions}}. Iseseisvad vastutavad töötlejad, kes andmeid saavad: {{privacy.activeIndependentRecipients}}. {{privacy.internationalTransferSafeguards}}

{{privacy.revenueCatStatus}}. Kui tellimust pakutakse ja ostad selle Google Play kaudu, saab Patternly RevenueCati vahendusel järgmised sinu kontoga seotud andmed: ostetud toode, kasutusõiguse olek, teave pikendamise ja aegumise kohta, teave tühistamise ja tagasimaksete kohta ning tehingu tunnus. Patternly talletab ka sinu ostukinnituse (tingimuste versioon, toode, kuvatud hind, keel, aeg, sinu taotlus alustada teenust kohe ja sinu kinnitus, et kaotad taganemisõiguse, kui teenus on täielikult osutatud). Neid andmeid kasutatakse Premiumi osutamiseks ning kaebuste ja tagasimaksete käsitlemiseks (GDPR-i artikli 6 lõike 1 punkt b) ja, kui maksu- või raamatupidamisõigus nõuab dokumentide säilitamist, nende säilitamiseks (GDPR-i artikli 6 lõike 1 punkt c). RevenueCat annab vastutavale töötlejale ka tellimuste koondstatistikat, näiteks aktiivsete tellimuste arvu; see tugineb vastutava töötleja õigustatud huvile mõista, kuidas teenust kasutatakse (GDPR-i artikli 6 lõike 1 punkt f), ja sa võid selle suhtes esitada vastuväite. Säilitamist kirjeldatakse jaotises 14. Google võib tehingu- ja tellimuskirjeid iseseisvalt säilitada. Patternly konto kustutamine ei tühista Google Play tellimust ega eemalda Google’i iseseisva vastutuse all olevaid kirjeid. Patternly vaatab oma volitatud töötlejad, saajad ja edastuskorrad üle iga kord, kui teenuseosutajad või nende töötlemiskohad muutuvad.

9. Säilitamine ja konto kustutamine

Konto ja sünkroonitud õpiandmeid hoitakse konto aktiivsuse ajal, välja arvatud juhul, kui kehtib lühem tähtaeg või varasem kehtiv taotlus. Konto kustutamisel eemaldatakse konto andmed, identiteediseosed ja autentimiskonto. Kustutamisel lahutatakse vanad kontoga seotud sisuteated kontoseosest. Kui saad hiljem tellimuse rakenduste poe kaudu, ei tühista konto kustutamine seda tellimust iseenesest.

Pärast kustutamist säilitab Patternly võtmega ühesuunalist pseudonüümi (moonutatud tähist, mida ei saa ilma salavõtmeta sinu tunnuseks tagasi muuta) üksnes selleks, et vältida kustutatud konto juhuslikku taastamist, {{privacy.deletionTombstoneRetentionDays}} päeva alates algsest kustutamisajast, ilma seda tähtaega uuendamata. Need on endiselt isikuandmed, mitte anonüümne teave, kuid sisselogimisteenuse pakkuja algset tunnust ei säilitata. Õiguslik alus on vastutava töötleja õigustatud huvi GDPR-i artikli 6 lõike 1 punkti f alusel; võid esitada sellele töötlemisele GDPR-i artikli 21 alusel vastuväite, võttes ühendust aadressil {{privacy.privacyEmail}}. Minimaalne tõend kustutamise lõpuleviimise kohta sisaldab läbipaistmatut toimingu ja kinnituse tunnust, kuupäeva ning tulemust. Seda võib pärast lõpuleviimist säilitada {{privacy.deletionEvidenceRetentionMonths}} kalendrikuud, et kontrollida toimingut kasutaja esitatud kinnitusnumbri alusel. See ei sisalda õpiajalugu. Selle õiguslik alus on vastutava töötleja õigustatud huvi GDPR-i artikli 6 lõike 1 punkti f alusel suuta näidata, et kustutamine viidi läbi, kooskõlas GDPR-i artikli 5 lõikes 2 sätestatud vastutuse põhimõttega; ka selle töötlemise suhtes võid esitada vastuväite. Patternly ei säilita pärast kustutamist üldist pettustevastast kirjet. {{privacy.backupPurgeDisclosure}}

10. Sinu õigused

Kohaldatava õiguse piires võid taotleda juurdepääsu ja GDPR-i artiklis 15 nõutud teavet, andmete parandamist, kustutamist, töötlemise piiramist või andmete ülekandmist või esitada vastuväite õigustatud huvil põhinevale töötlemisele (vt allpool). Patternly tugineb nõusolekule ainult jaotises 13 kirjeldatud rakenduse kasutuse koondarvude puhul; saad nõusoleku igal ajal tagasi võtta, ilma et see mõjutaks varasema töötlemise seaduslikkust. Kontakt: {{privacy.privacyEmail}}. Taotlused on tavaliselt tasuta. Patternly võib sinu isikut kontrollida ja peab vastama ühe kuu jooksul; kui seadus lubab, võib tähtaega pikendada veel kuni kahe kuu võrra, teatades sellest sulle esimese kuu jooksul ja selgitades põhjust. Keeldumine peab olema põhjendatud ning selgitama kaebuse esitamise ja kohtusse pöördumise võimalusi.

Õigus esitada vastuväiteid. Sul on õigus oma konkreetsest olukorrast lähtudes esitada igal ajal vastuväiteid töötlemisele, mis põhineb vastutava töötleja õigustatud huvidel (GDPR-i artikli 6 lõike 1 punkt f) ja on loetletud jaotises 13, eelkõige järgmise suhtes: konto ja teenuse turvalisus ning väärkasutuse ennetamine, sisuteated, konto kustutamise tähis, tõend lõpuleviidud kustutamise kohta, kirje sinu vastu võetud tingimuste versiooni kohta, õigusnõuete jaoks säilitatavad tõendid ja, kui tellimust pakutakse, tellimuste koondstatistika. Kirjuta aadressile {{privacy.privacyEmail}}. Sel juhul lõpetab Patternly töötlemise, välja arvatud juhul, kui ta tõendab, et töötlemiseks on mõjuv õiguspärane põhjus, mis kaalub üles sinu huvid, õigused ja vabadused, või kui töötlemine on vajalik õigusnõude koostamiseks, esitamiseks või kaitsmiseks.

Patternly võib küsida lisateavet, kui ta ei saa sind ilma selleta tuvastada, näiteks kui õpid külalisena. Kaebuse võid esitada muule pädevale asutusele või järgmisele järelevalveasutusele: {{privacy.supervisoryAuthority}}. Samuti võid taotleda kohtulikku õiguskaitset. Patternly ei tee üksnes automatiseeritud töötlemisel põhinevaid otsuseid, millel on õiguslik või samaväärselt oluline mõju.

11. Muudatused ja versiooni tõendid

Igal avaldatud poliitikal on jõustumiskuupäev ja muutumatu versioon. Olulistest muudatustest teatatakse seaduses nõutud viisil. Kui õiguslik alus on nõusolek, küsitakse vajaduse korral uus nõusolek. Konto olemasolu ajal säilitab Patternly kirjet selle kohta, millise keele, versiooni, aja ja ulatusega dokumendi konto kasutaja vastu võttis või millega tutvumist kinnitas (jaotis 14).

12. Vastutava töötleja andmed

{{privacy.registrationNumber}}. {{privacy.taxIdentifier}}. Patternly pakkumise piirkond: {{privacy.distributionTerritories}}.

13. Töötlemise eesmärgid ja õiguslikud alused

{{privacy.processingRegisterDisclosure}}

14. Üksikasjalikud säilitustähtajad

{{privacy.retentionRegisterDisclosure}}`,
  termsOfService: String.raw`Patternly kasutustingimused

Jõustumise aeg: {{terms.effectiveDate}}. Versioon {{documentVersion}}. Need tingimused on leping sinu ja Patternly operaatori (edaspidi „operaator“) vahel Patternly kasutamiseks. Operaator on {{terms.operatorLegalName}}, {{terms.operatorBusinessForm}}, {{terms.operatorRegisteredAddress}}.

1. Tingimustega nõustumine

Konto loomisel või Patternly kontopõhiste teenuste muul viisil kasutamisel nõustud nende tingimustega ja kinnitad, et oled tutvunud eraldi privaatsuspoliitikaga. Kui sa tingimustega ei nõustu, ära kontot loo. Külaliskasutusele, mille puhul pole nõustumist vaja, kehtivad siiski kohaldatav õigus ja rakenduse turvaliseks toimimiseks vajalikud reeglid.

2. Õigus teenust kasutada

Konto loomiseks pead olema vähemalt {{terms.minimumUserAge}}-aastane. Patternly ei paku vanema või eestkostja nõusoleku andmise võimalust, seega ei saa nooremad kasutajad kontot luua. Vanusereegli kohaldamisala: {{terms.minimumUserAgeScope}}. Esita konto kohta täpsed andmed ja hoia juurdepääsuandmeid turvaliselt.

3. Teenus

Patternly on sõltumatu õppevahend tehniliste töövestluste ja sertifitseerimisega seotud teemade harjutamiseks. See ei ole ametlik sertifitseerimisasutus, eksamiasutus, värbaja ega kool ning ei taga töökohta, eksamitulemusi ega kutsealast pädevust.

Teenuse täiustamisel võivad funktsioonid ja sisu muutuda. Olulistest muudatustest, mis mõjutavad aktiivset tasulist teenust või sinu seaduslikke õigusi, teatatakse kohaldatava õiguse järgi.

4. Külalisena kasutamine ja kontod

Mõnda funktsiooni saab kasutada külalisena, salvestades andmed seadmesse. Konto võib võimaldada toetatud andmete taastamist ja sünkroonimist. Vastutad oma kontol toimuva tegevuse eest, mis tuleneb sellest, et sa ei ole hoidnud oma juurdepääsuandmeid turvaliselt. Sa ei vastuta kolmanda isiku sellise tegevuse eest, mida sa ei oleks saanud mõistliku hoolsusega ära hoida. Teata volitamata juurdepääsust viivitamata.

Kontoteenuse leping sõlmitakse tähtajatult ja kehtib seni, kuni sina või operaator selle nende tingimuste kohaselt lõpetab. Patternly konto kustutamine lõpetab kontolepingu. Kui ostad hiljem Google Play kaudu tellimuse, ei tühista konto kustutamine seda iseenesest.

Saad konto kustutada rakenduses oleva kustutamisfunktsiooni kaudu. Privaatsuspoliitika selgitab, milliseid andmeid see mõjutab, millised säilitamisreeglid kehtivad ja millised on kustutamise piirid.

5. Rakenduse ja sisu litsents

Lepingu kehtivuse ajaks annab operaator sulle isikliku, mitteainuõigusliku ja üleandmatu õiguse kasutada teenust ning selle sisu isiklikuks õppimiseks nende tingimuste ja kohaldatava õiguse järgi. Patternly ja selle algupärane sisu on jätkuvalt intellektuaalomandi õigusega kaitstud.

Apple’i kaudu saadud rakenduse puhul kohaldatakse rakenduse litsentsile eraldi Apple’i standardset litsentsitud rakenduse lõppkasutaja litsentsilepingut, välja arvatud juhul, kui operaator esitab App Store’is rakenduse jaoks oma litsentsilepingu. Need tingimused reguleerivad Patternly teenust ega asenda Apple’i kohustuslikke tingimusi.

6. Lubatud kasutamine

Ära kasuta teenust vääralt, sega selle turvalisust või toimimist, sisene teise inimese kontole, automatiseeri ligipääsu väljaspool toetatud funktsioone, möödu juurdepääsukontrollidest, eralda ega levita edasi olulist osa sisust või kasuta Patternlyt seaduse või kolmandate isikute õiguste vastaselt.

Võid seadusega lubatud ulatuses tsiteerida piiratud osi, kuid ilma kirjaliku loata ei tohi küsimustepanka uuesti avaldada ega Patternly sisule juurdepääsu müüa.

7. Premium ja tellimused

Uued Premiumi ostud on praegu välja lülitatud, seega kehtivat tasulist pakkumist ei ole. Kui ostud hiljem lubatakse, on kavandatud pakkumine {{terms.premiumProductName}} (toote tunnus {{terms.premiumProductIdentifier}}), igakuine automaatselt uuenev digiteenus ilma prooviperioodita. Kavandatud hind Poolas koos kohaldatavate maksudega on {{terms.premiumPriceIncludingTaxes}} (arveldusperiood: {{terms.premiumBillingPeriod}}) ning iga pikendamise kavandatud hind on {{terms.premiumRenewalPriceIncludingTaxes}} (arveldusperiood: {{terms.premiumBillingPeriod}}). Need hinnad on plaanid, mitte praegune pakkumine; teiste riikide hinnad pole kinnitatud. Enne kui saad osta, näidatakse ostuekraanil müüjat, sinu riigis kehtivat hinda, pikendamisperioodi, Premiumi sisu, maksmise viisi ja aega, teenuse alguse aega ning seda, et tellimuse esitamine toob kaasa maksekohustuse. {{terms.premiumServiceScope}}

{{terms.merchantOfRecord}}. Kui tellimus tehakse tulevikus kättesaadavaks ja ostad selle Google Play kaudu, pakub Google selle poe makse- ja tellimuse haldamise kanalit; see ei vabasta operaatorit vastutusest Patternly lepingutingimustele vastavuse eest ega mõjuta sinu seadusest tulenevaid nõudeid vastutava kaupleja vastu.

Tellimus uueneb ainult enne ostu selgelt näidatud tingimustel. Kui ostad selle hiljem Google Play kaudu, saad tulevased pikendamised peatada Google Play tellimuste seadetes ning rakenduse või Patternly konto kustutamine ei tühista seda Google Play tellimust. Olulist hinnatõusu ei loeta kunagi vastuvõetuks üksnes Patternly kasutamise jätkamise tõttu; selleks on vaja kohaldatavat jaatava nõusoleku, uuesti ostmise või uuendamise korda.

Kui ostad hiljem tellimuse Google Play kaudu, võib Google tehingute tagasimakseid oma platvormil hallata. Patternly teenust, selle vastavust või sinu seaduslikke tarbijaõigusi puudutavad kaebused saad esitada ka operaatorile.

Premiumi juurdepääs algab kohe pärast ostu ainult siis, kui taotled eraldi sammuna sõnaselgelt, et teenuse osutamine algaks enne 14-päevase taganemistähtaja lõppu; see valik ei ole kunagi ette märgitud. Kui taganed pärast teenuse osutamise algust, võid olla kohustatud maksma proportsionaalse summa kuni taganemiseni osutatud teenuse eest, kui kohustuslik õigus seda lubab. Samas sammus kinnitad ka, et tead, et kaotad taganemisõiguse, kui teenus on täielikult osutatud. Üksnes teenuse osutamise algus ei jäta sind sellest õigusest ilma. Muus osas sinu seadusest tulenev taganemisõigus ei muutu. Kaebuse võid esitada igal ajal; 14-päevane tähtaeg ei piira kaebuste esitamist.

8. Kättesaadavus ja muudatused

Operaator püüab Patternlyt kättesaadavana hoida, kuid ei taga katkematut ega veatut juurdepääsu. Hooldus, turvaintsidendid, teenusepakkujate katkestused, seadme piirangud või õigusnõuded võivad funktsioone katkestada. Võrguühenduseta ja sünkroonitud andmed ei pruugi alati olla samal määral kättesaadavad.

Kui tasuline funktsioon lõpetatakse olulisel määral, pakub operaator kohaldatava tarbijakaitseõiguse ja ostuplatvormi reeglitega nõutud õiguskaitsevahendeid.

9. Teated ja suhtlus

Sisuteate või tugisõnumi esitamisel kinnitad, et see on seaduslik ega sisalda teadlikult materjali, mida sul pole õigust jagada. Sulle jäävad sõnumi õigused ning lubad operaatoril seda kasutada üksnes teate läbivaatamiseks, sinu toetamiseks, teenuse kaitsmiseks ja seadusest tulenevate kohustuste täitmiseks vajalikul määral. Privaatsuspoliitika kirjeldab seotud andmetöötlust.

10. Peatamine ja lõpetamine

Võid Patternly kasutamise igal ajal lõpetada ja konto kustutada. Kui platvormi tellimus muutub hiljem kättesaadavaks, võib olla vaja see platvormi kaudu eraldi tühistada. Operaator võib juurdepääsu proportsionaalselt piirata ainult olulise rikkumise, kinnitatud turvaohu, ebaseadusliku kasutuse, maksmata jätmise või siduva õigusnõude tõttu. Operaator võib kontolepingu lõpetada ainult olulise rikkumise tõttu, mida sa ei ole pärast teate saamist kõrvaldanud, ebaseadusliku kasutuse tõttu või seetõttu, et Patternly teenuse osutamine lõpetatakse. Operaator teatab sulle sellest püsival andmekandjal vähemalt 30 päeva ette, välja arvatud juhul, kui seadus nõuab kiiremat tegutsemist, ning tagastab lõpetamisele järgneva aja eest makstud summad.

Kui kahju vältimiseks või seaduse täitmiseks pole vaja kohe tegutseda, selgitab operaator põhjust, teatab sellest mõistliku aja ette ja annab võimaluse rikkumine kõrvaldada. Võid esitada vaide aadressil {{terms.complaintEmail}}. Kui piirangu alus lõpeb, taastatakse juurdepääs. Peatamine ei kõrvalda seadusest tulenevaid vastavuse, tagasimakse, andmete tagastamise, kaebuse või tühistamise õigusi. Kui ostad hiljem tellimuse Google Play kaudu, ei peata juurdepääsu piiramine iseenesest selle tulevasi pikendamisi.

11. Vastutus ja seadusest tulenevad õigused

Patternly pakub õppimise tuge, mitte kutse-, töö-, eksami-, õigus-, finants- ega muud reguleeritud nõu. Vastutad teenuse abil tehtud otsuste eest ja pead nõudeid kontrollima vastavalt asjaomaselt ametlikult asutuselt.

Operaator ei välista ega piira üldjuhul vastutust, mis tuleneb kohustuslikest õigusnormidest. Miski nendes tingimustes ei piira õigusi, mis on seotud digiteenuse lepingutingimustele vastavuse, nõutavate uuenduste, hinna alandamise, taganemise, lepingu lõpetamise, tagasimakse või kaebuste menetlemisega, ega vastutust tervisekahju, tahtluse või raske hooletuse eest ega muud vastutust, mida seaduse järgi ei saa piirata.

12. Kolmandate isikute teenused

Patternly võib kasutada Google’i ning autentimise, majutuse, teavituste ja arvelduse teenusepakkujaid. Nende enda tingimused võivad reguleerida sinu suhet nendega. Viited sertifitseerimisasutustele ja tehnoloogiaomanikele tähistavad õppeteemasid ega tähenda sponsorlust või heakskiitu.

13. Kohaldatav õigus ja vaidlused

Nendele tingimustele kohaldub {{terms.governingLaw}}. Kui oled tarbija, kelle harilik viibimiskoht on mõnes muus Euroopa Majanduspiirkonna riigis, ei võta see õiguse valik sinult kaitset, mille annavad sulle selle riigi õiguse kohustuslikud sätted. Kohtualluvuse aluseks on {{terms.competentCourts}}, ilma et see võtaks sinult kohustusliku tarbijakaitse või õiguse pöörduda kohaldatava õiguse järgi sinu elukohas kättesaadava kohtu poole.

Enne ametliku nõude esitamist võid ühendust võtta operaatoriga, et ta saaks küsimuse läbi vaadata. See ei piira seadusest tulenevaid kaebuse, järelevalveasutuse, kohtuvälise vaidluste lahendamise ega kohtusse pöördumise õigusi.

14. Teenuse, hinna ja tingimuste muudatused

Operaator võib digiteenust lisatasuta muuta ainult siin nimetatud mõjuval põhjusel: õigusnõuete täitmine, turvalisus, koostalitlusvõime, vigade parandamine või funktsioonide täiustamine, vähendamata kokkulepitud tasulise teenuse ulatust. Ebasoodsast muudatusest selgitatakse püsival andmekandjal vähemalt 30 päeva ette, välja arvatud juhul, kui kohene muudatus on rangelt vajalik seaduse või kiireloomulise turvaohu tõttu.

Kui selline muudatus mõjutab negatiivselt sinu juurdepääsu teenusele või selle kasutamist ja see mõju ei ole vähetähtis, võid lepingu tasuta lõpetada 30 päeva jooksul teate saamisest või muudatuse tegemisest, olenevalt sellest, kumb kuupäev on hilisem, välja arvatud juhul, kui operaator võimaldab sul lisatasuta säilitada muutmata ja lepingutingimustele vastava versiooni. Olulised hinnamuudatused eeldavad kohaldatavat jaatava nõusoleku, uuesti ostmise või uuendamise korda; kasutamise jätkamine ei ole vaikiv nõusolek.

Operaator võib neid tingimusi muuta ainult ühel järgmistest põhjustest: teenust mõjutav õigusaktide muudatus või ametiasutuse või kohtu siduv otsus; muudatus teenuse toimimises või pakutavates funktsioonides; teenuseosutajate või müügikanalite vahetumine; turvalisus või väärkasutuse ennetamine; vigade ja ebaselge sõnastuse parandamine. Operaator teatab sulle uuest versioonist e-posti teel või rakenduses, püsival andmekandjal, vähemalt 14 päeva enne selle jõustumist ja lisab muudatuste kokkuvõtte. Kui sa uue versiooniga ei nõustu, võid lepingu enne selle jõustumist lõpetada, kustutades oma konto ja, kui sul on tellimus, tühistades selle pikendamise. Sinu vastu võetud versioon jääb sulle püsival andmekandjal kättesaadavaks.

15. Lepingu sõlmimine ja püsiv tõend

Enne konto loomist või ostu tegemist on need tingimused ja nõutav lepingueelne teave tasuta kättesaadavad kujul, mille saad salvestada. Leping sõlmitakse, kui teed ühemõttelise toimingu, millega nõustud kindlaksmääratud versiooniga. Igal tasulise tellimuse nupul on kirjas, et tellimuse esitamine toob kaasa maksekohustuse.

Operaator kinnitab ostu püsival andmekandjal ja säilitab kirje tehinguga seotud tingimuste versiooni, pakkumise, hinna, uuendamise tingimuste, aja, keele ja nõusolekute kohta.

16. Tehnilised nõuded

{{terms.technicalRequirements}}. Konto autentimiseks, sünkroonimiseks ja operaatoriga suhtlemiseks on vaja internetiühendust. Kui poeostud lubatakse, on nende ostmiseks või taastamiseks vaja samuti internetiühendust. Toetatavad võrguühenduseta funktsioonid võivad piirduda seadmes juba olemasolevate andmetega.

{{terms.supportCommitment}}. Vajalikud turva- ja vastavusuuendused tarnitakse lepingu ja kohustusliku õiguse järgi nõutud perioodi jooksul.

17. Tarbija taganemisõigus

Kui oled selleks õigustatud tarbija, on sul üldjuhul õigus kauglepingust 14 päeva jooksul põhjuseta taganeda. Saada enne tähtaja lõppu ühemõtteline avaldus aadressile {{terms.withdrawalEmail}} või operaatori postiaadressile. Võid kirjutada: „Taganen käesolevaga [teenus] lepingust, mis telliti [kuupäev], nimi, aadress, kuupäev ja allkiri, kui avaldus saadetakse paberil.” Näidis on vabatahtlik.

18. Digiteenuse vastavus

Patternly peab vastama kirjeldusele, kokkulepitud tasulise teenuse ulatusele, funktsionaalsusele, ühilduvusele, ligipääsetavusele, järjepidevusele, turvalisusele ja uuendustele, mida võid lepingu ja kohustusliku õiguse alusel mõistlikult oodata. Kui teenus ei vasta neile nõuetele, teavita aadressil {{terms.complaintEmail}}. Võid nõuda vastavuse taastamist mõistliku aja jooksul ja olulise ebamugavuseta.

Kui seaduses sätestatud tingimused on täidetud, võid nõuda vastutavalt müüjalt proportsionaalset hinnaalandust või lepingu lõpetada ja saada kohaldatava tagasimakse. Kui ostsid Google Play kaudu, ei asenda selle tehingutööriistad neid õiguskaitsevahendeid.

19. Kaebused

Esita kaebus aadressile {{terms.complaintEmail}} või operaatori postiaadressile. Võimaluse korral märgi konto või tehing, kirjelda probleemi ja soovitud lahendust ning ära saada paroole. Operaator kinnitab kättesaamist püsival andmekandjal ja vastab 14 päeva jooksul, kui kohustuslik õigus ei näe ette lühemat tähtaega. 14-päevane vastamistähtaeg ei ole kaebuse esitamise tähtaeg.

20. Andmed pärast lepingu lõppemist

Kui kohaldatav õigus annab sulle õiguse enda esitatud või loodud mitteisiklik sisu kätte saada, taotle seda aadressil {{terms.complaintEmail}}. Operaator annab kohaldatava sisu tasuta, takistusteta, mõistliku aja jooksul ja tavapärases masinloetavas vormingus, arvestades seadusest tulenevaid erandeid.

21. Kohtuväline vaidluste lahendamine

See jaotis käsitleb tarbijavaidluste kohtuvälist lahendamist (ADR). {{terms.adrPosition}}. {{terms.adrEntity}}. See ei piira sinu õigust pöörduda tarbijakaitseasutuse või kohtu poole.

22. Operaator ja kontakt

Operaator: {{terms.operatorLegalName}}, {{terms.operatorBusinessForm}}. Aadress: {{terms.operatorRegisteredAddress}}. E-post: {{terms.operatorEmail}}. Telefon: {{terms.operatorPhone}}.

Patternly pakkumise piirkond: {{terms.distributionTerritories}}. {{terms.operatorRegistrationNumber}}. {{terms.operatorTaxIdentifier}}.`,
} as const;
