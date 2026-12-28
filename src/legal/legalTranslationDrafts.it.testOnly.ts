/** Full Italian translation draft. Test-only: this text is not approved for release. */
export const italianLegalTranslationDraftTestOnly = {
  privacyPolicy: String.raw`Informativa sulla privacy di Patternly

Entrata in vigore: {{privacy.effectiveDate}}. Versione {{documentVersion}}. La presente Informativa spiega come {{privacy.controllerLegalName}}, {{privacy.controllerBusinessForm}}, con sede in {{privacy.controllerAddress}} (il «Titolare»), tratta i dati personali in Patternly.

1. Titolare e contatti

Titolare del trattamento: {{privacy.controllerLegalName}}, {{privacy.controllerBusinessForm}}, {{privacy.controllerAddress}}. Contatto per la privacy: {{privacy.privacyEmail}}; telefono: {{privacy.controllerPhone}}. {{privacy.dpoContact}}.

2. Ambito e requisito di età

La presente Informativa riguarda l’app mobile, l’account e i servizi di sincronizzazione, il sito web di Patternly e i canali di assistenza o di segnalazione dei contenuti. L’apprendimento come ospite senza account può essere disponibile anche per gli utenti più giovani. La creazione autonoma di un account e la sincronizzazione cloud sono riservate a chi ha almeno 18 anni; Patternly non offre una procedura per ottenere il consenso di un genitore o tutore. Il sito web di Patternly non utilizza cookie analitici o pubblicitari. Il fornitore di hosting tratta i dati tecnici delle richieste, come l’indirizzo IP, per fornire e proteggere le pagine. La pagina di eliminazione dell’account, ove disponibile, ti fa accedere (con e-mail e password, con Google o, se offerto, con Apple) senza mantenere l’accesso memorizzato nel browser e salva nel browser una sola voce tecnica fino al termine dell’eliminazione.

3. Dati conservati sul dispositivo

L’uso come ospite o con un account può comportare la conservazione sul dispositivo di un identificativo dell’installazione e del set di dati locale, del percorso scelto, degli obiettivi, delle impostazioni, delle sessioni di apprendimento, delle risposte, dei risultati, della coda di ripasso, dello stato di recupero, del calendario delle notifiche e della coda di invio delle segnalazioni di contenuto. I promemoria locali sono programmati sul dispositivo; al momento Patternly non registra un token per le notifiche push del server.

I dati locali di apprendimento sono protetti dai controlli di archiviazione del dispositivo utilizzati da Patternly. I dati che restano soltanto sul dispositivo non vengono inviati al Titolare, a meno che tu non crei un account e sincronizzi un dato ammesso, invii una segnalazione o utilizzi un’altra funzione di rete.

4. Dati dell’account e di autenticazione

Per gli account, Patternly tratta gli identificativi utente di Firebase e Patternly, l’indirizzo e-mail, lo stato di verifica, il fornitore di autenticazione e le date e ore rilevanti per la sicurezza, al fine di creare e proteggere l’account, autenticare le richieste, sincronizzare i dati supportati, recuperare l’accesso e prevenire gli abusi. Le basi giuridiche sono l’esecuzione del contratto di servizio e il legittimo interesse del Titolare alla sicurezza del servizio; gli obblighi di legge si applicano quando i dati devono essere conservati. Il conferimento dell’indirizzo e-mail è facoltativo, ma senza di esso non puoi creare un account né usare la sincronizzazione; senza account puoi comunque imparare come ospite.

Google e Firebase trattano i dati di autenticazione e di attestazione del dispositivo secondo le proprie condizioni. Se “Accedi con Apple” sarà reso disponibile e sceglierai questo metodo, anche Apple potrà trattare dati di autenticazione secondo le proprie condizioni. Ai sensi dell’articolo 14 del regolamento (UE) 2016/679 (GDPR), questi fornitori possono essere fonti dalle quali Patternly riceve identificativi dell’identità e del fornitore, l’indirizzo e-mail e il nome, quando restituiti, nonché segnali di attestazione del dispositivo o di sicurezza. Se scegli “Accedi con Apple”, Patternly richiede l’accesso a e-mail e nome e utilizza i campi restituiti solo per l’autenticazione e la gestione dell’account.

5. Dati di apprendimento e sincronizzazione

Quando la sincronizzazione è attiva, Patternly invia al proprio backend il percorso selezionato e i dati di apprendimento completati, quali riepiloghi delle sessioni, risultati, risposte, stato dei ripassi, versioni, date e ore e identificativi del dispositivo o del set di dati. Le sessioni non completate, i timer, le preferenze e le impostazioni delle notifiche non vengono sincronizzati. La finalità e la base giuridica consistono nel fornire il servizio di sincronizzazione dell’account e mantenerne l’integrità.

I progressi di apprendimento sono conservati finché l’account esiste e vengono rimossi tramite la procedura di eliminazione dell’account, fatti salvi i limitati elementi probatori di eliminazione descritti di seguito. I metadati delle operazioni di sincronizzazione completate sono conservati per {{privacy.completedSyncOperationRetentionDays}} giorni dal completamento.

6. Segnalazioni di contenuto e comunicazioni

Una segnalazione di contenuto può includere una categoria, una descrizione libera facoltativa, un identificativo casuale dell’invio, identificativi del contenuto e del pacchetto, percorso, lingua, versione dell’app, piattaforma, data e ora e un token App Check o di attestazione del dispositivo. Il modulo per le segnalazioni di contenuto non allega un account né un’e-mail di contatto. Una descrizione libera può comunque contenere dati personali. Il server riceve l’indirizzo IP della connessione e lo trasforma in un identificativo unidirezionale utilizzato solo per limitare le segnalazioni ripetute. Non inserire password o dati sensibili non necessari.

Le segnalazioni sono trattate per migliorare i contenuti e proteggere il canale di segnalazione. La base giuridica è il legittimo interesse del Titolare, ai sensi dell’articolo 6, paragrafo 1, lettera f), GDPR, a mantenere accurati i contenuti e proteggere il canale di segnalazione; puoi opporti ai sensi dell’articolo 21 GDPR. Tutte le segnalazioni di contenuto sono conservate per {{privacy.contentReportRetentionDays}} giorni dalla ricezione. L’identificativo unidirezionale dell’IP serve a limitare il numero di segnalazioni che possono essere inviate nell’arco di {{privacy.reportRateLimitIdentifierRetentionSeconds}} secondi (un’ora). Ogni nuova segnalazione accettata che non sia un duplicato fissa la scadenza dell’identificativo a {{privacy.reportRateLimitIdentifierRetentionSeconds}} secondi dalla ricezione. I dati scaduti vengono rimossi automaticamente, anche con un certo ritardo. Una segnalazione accettata localmente viene rimossa dopo che il server ne ha confermato la ricezione. Una segnalazione non confermata nella coda di invio locale viene rimossa automaticamente dopo {{privacy.localReportOutboxRetentionDays}} giorni.

7. Sicurezza e dati tecnici

Patternly utilizza token di autenticazione, segnali App Check o di attestazione del dispositivo, metadati delle richieste, identificativi per i limiti di frequenza ottenuti applicando una funzione di hash a dati di rete o e-mail, registri operativi e registrazioni di eventi di sicurezza per proteggere gli account, indagare sui malfunzionamenti e prevenire gli abusi. Patternly non utilizza kit di sviluppo (SDK) pubblicitari o di tracciamento tra app, né un SDK esterno generico di analisi del prodotto, né un SDK esterno per la segnalazione degli arresti anomali. Se viene offerto un abbonamento, RevenueCat tratta la cronologia degli acquisti per gestirlo e fornisce al Titolare statistiche aggregate sugli abbonamenti, come descritto nella sezione 8.

I registri operativi sono conservati per {{privacy.operationalLogRetentionDays}} giorni e i registri di sicurezza per {{privacy.securityLogRetentionDays}} giorni. Patternly rimuove le credenziali e il contenuto delle richieste dai registri dell’ambiente di produzione. Questa versione non crea né copia più codici di recupero dell’account. Un codice copiato da una versione precedente può rimanere negli appunti di sistema. Se il relativo indicatore di pulizia è ancora presente, Patternly tenta di cancellare il codice corrispondente alla scadenza registrata, {{privacy.clipboardRecoveryCodeRetentionMinutes}} minuti dopo la copia, quando il sistema operativo lo consente. Non rimuove i contenuti copiati successivamente; ciò non garantisce che sia stata cancellata ogni copia storica.

8. Responsabili del trattamento, destinatari e trasferimenti

Patternly si avvale dei seguenti fornitori di servizi in qualità di responsabili del trattamento: {{privacy.activeCloudProcessors}}. Le e-mail transazionali sono inviate tramite {{privacy.emailDeliveryProvider}}. Il database e il backend di Patternly sono ospitati nella regione {{privacy.hostingRegions}}. Titolari autonomi del trattamento che ricevono dati: {{privacy.activeIndependentRecipients}}. {{privacy.internationalTransferSafeguards}}

{{privacy.revenueCatStatus}}. Se viene offerto un abbonamento e lo acquisti tramite Google Play, Patternly riceve tramite RevenueCat, in collegamento con il tuo account: il prodotto acquistato, lo stato del diritto a usare Premium, le informazioni su rinnovo e scadenza, le informazioni su annullamento e rimborsi e un identificativo della transazione. Patternly registra inoltre la tua conferma di acquisto (versione delle Condizioni, prodotto, prezzo visualizzato, lingua, data e ora, la tua richiesta di avviare immediatamente il servizio e il tuo riconoscimento del fatto che perderai il diritto di recesso quando il servizio sarà stato completamente eseguito). Questi dati sono usati per fornire Premium e per gestire reclami e rimborsi (articolo 6, paragrafo 1, lettera b), GDPR) e, quando la normativa fiscale o contabile richiede delle registrazioni, per conservarle (articolo 6, paragrafo 1, lettera c), GDPR). RevenueCat fornisce inoltre al Titolare statistiche aggregate sugli abbonamenti, come il numero di abbonamenti attivi; ciò si basa sul legittimo interesse del Titolare a comprendere come viene utilizzato il servizio (articolo 6, paragrafo 1, lettera f), GDPR), e puoi opporti. La conservazione è descritta nella sezione 14. Google può conservare autonomamente i dati delle transazioni e degli abbonamenti. L’eliminazione di un account Patternly non annulla un abbonamento Google Play né rimuove i dati controllati autonomamente da Google. Patternly riesamina i propri responsabili del trattamento, i destinatari e gli accordi sui trasferimenti ogni volta che cambiano i fornitori o i luoghi in cui avviene il trattamento.

9. Conservazione ed eliminazione dell’account

I dati dell’account e dell’apprendimento sincronizzato sono conservati finché l’account è attivo, salvo che si applichi un termine più breve o una richiesta valida precedente. L’eliminazione dell’account rimuove i dati dell’account, le associazioni di identità e l’account di autenticazione. Le segnalazioni di contenuto precedenti collegate all’account vengono scollegate da esso. Se in futuro ottieni un abbonamento tramite uno store di app, l’eliminazione dell’account non annulla di per sé quell’abbonamento.

Dopo l’eliminazione, Patternly conserva uno pseudonimo unidirezionale a chiave (un contrassegno cifrato che senza una chiave segreta non può essere ricondotto al tuo identificativo) al solo scopo di impedire il ripristino accidentale dell’account eliminato, per {{privacy.deletionTombstoneRetentionDays}} giorni dall’eliminazione originaria, senza rinnovo di tale periodo. Resta un dato personale; non è anonimo, ma l’identificativo originale rilasciato dal fornitore di accesso non viene conservato. La base giuridica è il legittimo interesse del Titolare ai sensi dell’articolo 6, paragrafo 1, lettera f), GDPR; puoi opporti a questo trattamento ai sensi dell’articolo 21 GDPR contattando {{privacy.privacyEmail}}. Una prova minima dell’avvenuta eliminazione, contenente un identificativo opaco dell’operazione e di conferma, la data e l’esito, può essere conservata per {{privacy.deletionEvidenceRetentionMonths}} mesi di calendario dal completamento per verificare l’operazione tramite il numero di conferma fornito dall’utente. Non contiene la cronologia di apprendimento. La base giuridica è il legittimo interesse del Titolare, ai sensi dell’articolo 6, paragrafo 1, lettera f), GDPR, a poter dimostrare che l’eliminazione è stata eseguita, in linea con il principio di responsabilizzazione di cui all’articolo 5, paragrafo 2, GDPR; puoi opporti anche a questo trattamento. Dopo l’eliminazione Patternly non conserva un registro antifrode generale. {{privacy.backupPurgeDisclosure}}

10. I tuoi diritti

Nei limiti della legge applicabile, puoi chiedere l’accesso e le informazioni richieste dall’articolo 15 GDPR, la rettifica, la cancellazione, la limitazione, la portabilità dei dati, oppure opporti al trattamento basato sul legittimo interesse (vedi sotto). Patternly si basa sul consenso solo per i totali di utilizzo dell’app descritti nella sezione 13; puoi revocare il consenso in qualsiasi momento senza pregiudicare la liceità del trattamento precedente. Contatta {{privacy.privacyEmail}}. Le richieste sono normalmente gratuite. Patternly può verificare la tua identità e deve rispondere entro un mese; ove consentito dalla legge, il termine può essere prorogato di due mesi ulteriori, dopo averti informato entro il primo mese spiegandone il motivo. Ogni rifiuto deve essere motivato e illustrare le possibilità di reclamo e di ricorso giudiziario.

Diritto di opposizione. Puoi opporti in qualsiasi momento, per motivi connessi alla tua situazione particolare, al trattamento basato sul legittimo interesse del Titolare (articolo 6, paragrafo 1, lettera f), GDPR) elencato nella sezione 13, in particolare: la sicurezza dell’account e del servizio e la prevenzione degli abusi, le segnalazioni di contenuto, il marcatore di eliminazione dell’account, la prova dell’avvenuta eliminazione, la registrazione della versione delle Condizioni che hai accettato, le prove conservate per eventuali azioni legali e, se viene offerto un abbonamento, le statistiche aggregate sugli abbonamenti. Scrivi a {{privacy.privacyEmail}}. Patternly cesserà allora il trattamento, a meno che dimostri motivi legittimi cogenti che prevalgono sui tuoi interessi, diritti e libertà, oppure che il trattamento sia necessario per accertare, esercitare o difendere un diritto in sede giudiziaria.

Patternly può chiedere informazioni aggiuntive quando senza di esse non è in grado di identificarti, per esempio quando impari come ospite. Puoi presentare reclamo contattando {{privacy.supervisoryAuthority}} o un’altra autorità competente e chiedere tutela giudiziaria. Patternly non adotta decisioni basate unicamente sul trattamento automatizzato che producano effetti giuridici o incidano in modo analogo significativamente sulla persona.

11. Modifiche e prova della versione

Ogni Informativa pubblicata ha una data di entrata in vigore e una versione immutabile. Le modifiche sostanziali sono comunicate come richiesto dalla legge. Finché l’account esiste, Patternly conserva una registrazione della lingua, della versione, della data e ora e dell’ambito di quanto l’utente dell’account ha accettato o di cui ha preso visione (sezione 14).

12. Dati del Titolare

{{privacy.registrationNumber}}. {{privacy.taxIdentifier}}. Area in cui è offerto Patternly: {{privacy.distributionTerritories}}.

13. Finalità del trattamento e basi giuridiche

{{privacy.processingRegisterDisclosure}}

14. Termini dettagliati di conservazione

{{privacy.retentionRegisterDisclosure}}`,
  termsOfService: String.raw`Condizioni di servizio di Patternly

Entrata in vigore: {{terms.effectiveDate}}. Versione {{documentVersion}}. Le presenti Condizioni costituiscono l’accordo tra te e il gestore di Patternly (il «Gestore») per l’utilizzo di Patternly. Il Gestore è {{terms.operatorLegalName}}, {{terms.operatorBusinessForm}}, {{terms.operatorRegisteredAddress}}.

1. Accettazione delle Condizioni

Creando un account o utilizzando in altro modo i servizi Patternly basati su account, accetti le presenti Condizioni e dichiari di aver preso visione della distinta Informativa sulla privacy. Se non le accetti, non creare un account. L’uso come ospite che non richiede accettazione resta soggetto alla legge applicabile e alle regole necessarie per il funzionamento sicuro dell’app.

2. Requisiti di idoneità

Per creare un account devi avere almeno {{terms.minimumUserAge}} anni. Patternly non prevede una procedura per il consenso di un genitore o tutore; pertanto gli utenti più giovani non possono creare un account. La regola sull’età riguarda {{terms.minimumUserAgeScope}}. Devi fornire informazioni esatte per l’account e proteggere le credenziali di accesso.

3. Il servizio

Patternly è uno strumento indipendente per esercitarsi su colloqui tecnici e argomenti relativi alle certificazioni. Non è un ente ufficiale di certificazione, un’autorità d’esame, un recruiter o una scuola e non garantisce occupazione, risultati d’esame o competenze professionali.

Le funzioni e i contenuti possono cambiare con il miglioramento del servizio. Le modifiche sostanziali che incidono su un servizio a pagamento attivo o sui tuoi diritti legali saranno comunicate secondo quanto richiesto dalla legge applicabile.

4. Uso come ospite e account

Alcune funzioni possono essere utilizzate come ospite e conservano dati sul dispositivo. Un account può consentire il recupero e la sincronizzazione dei dati supportati. Sei responsabile delle attività svolte sul tuo account che derivano dal fatto che non hai custodito in modo sicuro le credenziali di accesso. Non sei responsabile delle attività di terzi che non avresti potuto impedire con la ragionevole diligenza. Segnala senza ritardo qualsiasi accesso non autorizzato.

Il contratto per il servizio dell’account è concluso a tempo indeterminato e continua finché tu o il Gestore non vi ponete fine secondo le presenti Condizioni. L’eliminazione dell’account Patternly pone fine al contratto relativo all’account. Se in futuro acquisti un abbonamento tramite Google Play, l’eliminazione dell’account Patternly non annulla di per sé quell’abbonamento.

Puoi eliminare l’account tramite la funzione di eliminazione disponibile nell’app. L’Informativa sulla privacy spiega quali dati sono interessati, le regole di conservazione e i limiti dell’eliminazione.

5. Licenza dell’app e dei contenuti

Per la durata del contratto, il Gestore ti concede un diritto personale, non esclusivo e non trasferibile di utilizzare il servizio e i relativi contenuti per il tuo apprendimento, nel rispetto delle presenti Condizioni e della legge applicabile. Patternly e i suoi contenuti originali restano protetti dalle norme sulla proprietà intellettuale.

Per un’app ottenuta tramite Apple, alla licenza dell’app si applica separatamente il contratto di licenza standard di Apple per l’utente finale delle applicazioni concesse in licenza (Apple Standard Licensed Application End User License Agreement), salvo che il Gestore fornisca nell’App Store un proprio contratto di licenza per l’app. Le presenti Condizioni disciplinano il servizio Patternly e non sostituiscono le condizioni obbligatorie di Apple.

6. Uso consentito

Non abusare del servizio, interferire con la sua sicurezza o il suo funzionamento, accedere all’account di un’altra persona, automatizzare l’accesso al di fuori delle funzioni supportate, eludere i controlli di accesso, estrarre o ridistribuire parti sostanziali dei contenuti, né utilizzare Patternly in violazione della legge o dei diritti di terzi.

Puoi citare parti limitate nei casi consentiti dalla legge, ma non puoi ripubblicare la banca delle domande né vendere l’accesso ai contenuti di Patternly senza autorizzazione scritta.

7. Premium e abbonamenti

I nuovi acquisti Premium sono attualmente disabilitati, quindi non è in vigore alcuna offerta a pagamento. Se gli acquisti saranno abilitati in futuro, l’offerta prevista è {{terms.premiumProductName}} (identificativo prodotto {{terms.premiumProductIdentifier}}), un servizio digitale mensile con rinnovo automatico e senza periodo di prova. Il prezzo previsto in Polonia, imposte applicabili incluse, è di {{terms.premiumPriceIncludingTaxes}} per {{terms.premiumBillingPeriod}}, e ogni rinnovo è previsto al prezzo di {{terms.premiumRenewalPriceIncludingTaxes}} per {{terms.premiumBillingPeriod}}. Questi prezzi sono solo previsti e non costituiscono un’offerta attuale; i prezzi per altri paesi non sono confermati. Prima che tu possa acquistare, la schermata di acquisto mostrerà il venditore, il prezzo corrente per il tuo paese, il periodo di rinnovo, che cosa comprende Premium, come e quando si paga, quando inizia il servizio e che l’invio dell’ordine comporta un obbligo di pagamento. {{terms.premiumServiceScope}}

{{terms.merchantOfRecord}}. Se un abbonamento sarà reso disponibile in futuro e lo acquisti tramite Google Play, Google fornisce il canale di pagamento e di gestione degli abbonamenti di tale store; ciò non elimina la responsabilità del Gestore per la conformità di Patternly né i tuoi diritti di legge nei confronti del professionista responsabile.

Ogni abbonamento si rinnoverà solo alle condizioni chiaramente mostrate prima dell’acquisto. Se in futuro ne acquisti uno tramite Google Play, puoi interrompere i rinnovi futuri dalle impostazioni degli abbonamenti Google Play; eliminare l’app o l’account Patternly non annulla quell’abbonamento Google Play. Un aumento sostanziale del prezzo non è mai accettato per il solo fatto di continuare a utilizzare Patternly; richiede la procedura applicabile di consenso esplicito, nuovo acquisto o rinnovo.

Se in futuro acquisti un abbonamento tramite Google Play, Google può gestire i rimborsi delle transazioni tramite la propria piattaforma. Puoi comunque inviare al Gestore reclami sul servizio Patternly, sulla sua conformità o sui rimedi legali per i consumatori.

L’accesso Premium inizia immediatamente dopo l’acquisto solo se chiedi espressamente, con un passaggio separato, che il servizio inizi prima della scadenza del periodo di recesso di 14 giorni; questa scelta non è mai preselezionata. Se recedi dopo l’inizio del servizio, potresti dover pagare un importo proporzionale al servizio fornito fino al recesso, ove le norme inderogabili lo consentano. Nello stesso passaggio riconosci anche che perderai il diritto di recesso quando il servizio sarà stato completamente eseguito. Il solo inizio del servizio non ti fa perdere questo diritto. Per il resto, il tuo diritto di recesso previsto dalla legge resta invariato. Puoi presentare un reclamo in qualsiasi momento; il termine di 14 giorni non limita i reclami.

8. Disponibilità e modifiche

Il Gestore mira a mantenere Patternly disponibile, ma non garantisce un accesso ininterrotto o privo di errori. Manutenzione, incidenti di sicurezza, interruzioni dei fornitori, limiti dei dispositivi o obblighi di legge possono interrompere alcune funzioni. I dati disponibili offline e quelli sincronizzati potrebbero non essere sempre ugualmente accessibili.

Se una funzione a pagamento viene interrotta in modo sostanziale, il Gestore fornirà i rimedi richiesti dalla legge applicabile a tutela dei consumatori e dalle regole della piattaforma di acquisto.

9. Segnalazioni e comunicazioni

Se invii una segnalazione di contenuto o un messaggio di assistenza, confermi che è lecito e che non vi includi consapevolmente materiale che non hai diritto di condividere. Conservi i diritti sul tuo messaggio e autorizzi il Gestore a utilizzarlo solo nella misura necessaria per esaminare la segnalazione, assisterti, proteggere il servizio e adempiere agli obblighi di legge. L’Informativa sulla privacy descrive il trattamento dei dati associato.

10. Sospensione e cessazione

Puoi smettere di usare Patternly ed eliminare l’account in qualsiasi momento. Se in futuro sarà disponibile un abbonamento tramite una piattaforma, potrebbe essere necessario annullarlo separatamente attraverso tale piattaforma. Il Gestore può limitare in modo proporzionato l’accesso solo in caso di violazione sostanziale, minaccia verificata alla sicurezza, uso illecito, mancato pagamento o obbligo giuridico vincolante. Il Gestore può recedere dal contratto relativo all’account solo per una violazione sostanziale a cui non hai posto rimedio dopo esserne stato avvisato, per uso illecito o perché il servizio Patternly viene cessato. Il Gestore ti darà un preavviso di almeno 30 giorni su un supporto durevole, salvo che la legge gli imponga di agire prima, e rimborserà l’importo eventualmente pagato per il periodo successivo alla cessazione del contratto.

Salvo che sia necessario intervenire immediatamente per prevenire un danno o rispettare la legge, il Gestore spiegherà il motivo, darà un ragionevole preavviso e la possibilità di rimediare alla violazione. Puoi presentare ricorso a {{terms.complaintEmail}}. L’accesso sarà ripristinato quando viene meno la causa. La sospensione non elimina i diritti legali alla conformità, al rimborso, alla restituzione dei dati, al reclamo o alla cancellazione. Se in futuro acquisti un abbonamento tramite Google Play, la sospensione non annulla di per sé i rinnovi futuri di tale abbonamento.

11. Responsabilità e diritti inderogabili

Patternly fornisce supporto all’apprendimento, non consulenza professionale, lavorativa, d’esame, legale, finanziaria o di altro ambito regolamentato. Resti responsabile delle decisioni prese usando il servizio e della verifica dei requisiti presso la competente autorità ufficiale.

Il Gestore non esclude né limita in via generale la responsabilità prevista dalle norme inderogabili. Nulla nelle presenti Condizioni limita i diritti relativi alla conformità dei servizi digitali, agli aggiornamenti dovuti, alla riduzione del prezzo, al recesso, alla risoluzione, al rimborso, alla gestione dei reclami, ai danni alla persona, al dolo, alla colpa grave o a qualsiasi altra responsabilità che non possa essere limitata per legge.

12. Servizi di terzi

Patternly può utilizzare Google e fornitori di autenticazione, hosting, notifiche e fatturazione. I loro termini possono disciplinare il tuo rapporto con loro. I riferimenti a enti di certificazione e titolari di tecnologia identificano argomenti di apprendimento e non implicano sponsorizzazione o approvazione.

13. Legge applicabile e controversie

Alle presenti Condizioni si applica {{terms.governingLaw}}. Se sei un consumatore con residenza abituale in un altro paese dello Spazio economico europeo, questa scelta della legge applicabile non ti priva della protezione assicurata dalle norme inderogabili della legge di quel paese. A determinare la giurisdizione sono {{terms.competentCourts}}, senza privarti delle tutele inderogabili previste per i consumatori né del diritto di proporre una domanda davanti a un giudice che, secondo la legge applicabile, è disponibile nel tuo luogo di residenza.

Prima di avviare un’azione formale puoi contattare il Gestore affinché esamini la questione. Ciò non limita i diritti previsti dalla legge di presentare un reclamo, rivolgersi all’autorità competente, ricorrere alla risoluzione alternativa delle controversie o adire il giudice.

14. Modifiche al servizio, ai prezzi e alle Condizioni

Il Gestore può modificare il servizio digitale senza costi aggiuntivi solo per un motivo valido qui indicato: conformità alla legge, sicurezza, interoperabilità, correzione di difetti o miglioramento delle funzioni senza ridurre l’ambito del servizio a pagamento concordato. Una modifica sfavorevole sarà spiegata su un supporto durevole con almeno 30 giorni di anticipo, salvo che la legge richieda tassativamente una modifica immediata o sussista una minaccia urgente alla sicurezza.

Se tale modifica incide negativamente sul tuo accesso al servizio o sul suo utilizzo, e l’effetto non è trascurabile, puoi recedere dal contratto gratuitamente entro 30 giorni dalla ricezione dell’avviso o dalla modifica, se successiva, a meno che il Gestore ti consenta di mantenere senza costi aggiuntivi la versione invariata e conforme. Le modifiche sostanziali del prezzo richiedono la procedura applicabile di consenso esplicito, nuovo acquisto o rinnovo; il semplice proseguimento dell’uso non costituisce consenso tacito.

Il Gestore può modificare le presenti Condizioni solo per uno di questi motivi: una modifica della legge, o una decisione vincolante di un’autorità o di un giudice, che incide sul servizio; una modifica del funzionamento del servizio o delle funzioni offerte; un cambiamento dei fornitori o dei canali di vendita; la sicurezza o la prevenzione degli abusi; la correzione di errori e di formulazioni poco chiare. Il Gestore ti informerà della nuova versione per e-mail o nell’app, su un supporto durevole, almeno 14 giorni prima che abbia effetto, con un riepilogo delle modifiche. Se non accetti la nuova versione, puoi recedere dal contratto prima che abbia effetto eliminando l’account e, se hai un abbonamento, annullandone il rinnovo. La versione che hai accettato resta a tua disposizione su un supporto durevole.

15. Conclusione del contratto e prova durevole

Prima che tu crei un account o effettui un acquisto, le presenti Condizioni e le informazioni precontrattuali richieste sono disponibili gratuitamente in una forma che puoi salvare. Il contratto si conclude quando compi un’azione inequivocabile con cui accetti la versione identificata. Ogni pulsante per un ordine a pagamento indica che l’invio dell’ordine comporta un obbligo di pagamento.

Il Gestore conferma l’acquisto su un supporto durevole e conserva una registrazione della versione delle Condizioni, dell’offerta, del prezzo, delle condizioni di rinnovo, della data e ora, della lingua e dei consensi associati alla transazione.

16. Requisiti tecnici

{{terms.technicalRequirements}}. L’accesso a Internet è necessario per autenticare l’account, sincronizzare i dati e comunicare con il Gestore. Se gli acquisti tramite store saranno abilitati, servirà una connessione anche per effettuarli o ripristinarli. Le funzioni offline supportate possono limitarsi ai dati già disponibili sul dispositivo.

{{terms.supportCommitment}}. Gli aggiornamenti necessari per la sicurezza e la conformità saranno forniti per il periodo richiesto dal contratto e dalle norme inderogabili.

17. Recesso del consumatore

Se sei un consumatore che ne ha diritto, in generale hai 14 giorni per recedere da un contratto a distanza senza indicare il motivo. Prima della scadenza invia una dichiarazione inequivocabile a {{terms.withdrawalEmail}} o all’indirizzo postale del Gestore. Puoi scrivere: «Con la presente recedo dal contratto per [servizio], ordinato il [data]», indicando nome, indirizzo, data e, se la invii su carta, apponendo la firma. Il modello è facoltativo.

18. Conformità del servizio digitale

Patternly deve essere conforme alla descrizione, all’ambito del servizio a pagamento concordato, alle funzionalità, alla compatibilità, all’accessibilità, alla continuità, alla sicurezza e agli aggiornamenti che puoi ragionevolmente attenderti in base al contratto e alla legge inderogabile. Se non lo è, avvisa {{terms.complaintEmail}}. Puoi richiedere il ripristino della conformità entro un termine ragionevole e senza notevoli inconvenienti.

Quando ricorrono le condizioni di legge, puoi chiedere al professionista responsabile una riduzione proporzionata del prezzo oppure risolvere il contratto e ottenere il rimborso applicabile. Se hai acquistato tramite Google Play, i relativi strumenti di transazione non sostituiscono questi rimedi.

19. Reclami

Invia il reclamo a {{terms.complaintEmail}} o all’indirizzo postale del Gestore. Se possibile, identifica l’account o la transazione, descrivi il problema e il rimedio richiesto ed evita di inviare password. Il Gestore confermerà la ricezione su un supporto durevole e risponderà entro 14 giorni dalla ricezione, salvo che si applichi un termine inderogabile più breve. Il termine di risposta di 14 giorni non è un termine per presentare il reclamo.

20. Dati dopo la cessazione

Se la legge applicabile ti riconosce il diritto di recuperare contenuti non personali da te forniti o creati, puoi richiederli tramite {{terms.complaintEmail}}. Il Gestore fornisce i contenuti pertinenti gratuitamente, senza ostacoli, entro un termine ragionevole e in un formato leggibile da una macchina di uso comune, fatte salve le eccezioni di legge.

21. Risoluzione extragiudiziale delle controversie

Questa sezione riguarda la risoluzione extragiudiziale delle controversie dei consumatori (risoluzione alternativa delle controversie, ADR). {{terms.adrPosition}}. {{terms.adrEntity}}. Ciò non limita il tuo diritto di rivolgerti a un’autorità per la tutela dei consumatori o a un giudice.

22. Gestore e contatti

Gestore: {{terms.operatorLegalName}}, {{terms.operatorBusinessForm}}. Indirizzo: {{terms.operatorRegisteredAddress}}. E-mail: {{terms.operatorEmail}}. Telefono: {{terms.operatorPhone}}.

Area in cui è offerto Patternly: {{terms.distributionTerritories}}. {{terms.operatorRegistrationNumber}}. {{terms.operatorTaxIdentifier}}.`,
} as const;
