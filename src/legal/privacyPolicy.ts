import { legalVariables, type LegalVariables } from "./legalVariables";

export function renderPrivacyPolicy(vars: LegalVariables) {
  return Object.freeze({
    en: String.raw`Patternly Privacy Policy

Effective ${vars.privacy.effectiveDate.en}. Version ${vars.documentVersion.en}. This Policy explains how ${vars.privacy.controllerLegalName.en}, ${vars.privacy.controllerBusinessForm.en}, at ${vars.privacy.controllerAddress.en} (the “Controller”) processes personal data in Patternly.

1. Controller and contact

Controller: ${vars.privacy.controllerLegalName.en}, ${vars.privacy.controllerBusinessForm.en}, ${vars.privacy.controllerAddress.en}. Privacy contact: ${vars.privacy.privacyEmail.en}; phone: ${vars.privacy.controllerPhone.en}. ${vars.privacy.dpoContact.en}.

2. Scope and age policy

This Policy covers the mobile app, account and synchronization services, the Patternly website, and support or content-report channels. Account-free guest learning can be available to younger users. Self-service account creation and cloud synchronization are restricted to users aged 18 or over; Patternly does not provide a guardian-consent process. The Patternly website does not use analytics or advertising cookies. The hosting provider processes technical request data, such as the IP address, to deliver and secure the pages. The account-deletion page, where available, signs you in (by email and password, with Google or, if offered, with Apple) without keeping the sign-in in the browser, and stores one technical entry in the browser until the deletion finishes.

3. Data kept on your device

Guest and account use may store an installation identifier, local dataset identifier, selected track, goals, settings, learning sessions, answers, results, review queue, recovery state, notification schedule and content-report outbox on the device. Local reminders are scheduled on the device; Patternly does not currently register a server push token.

Local learning data is protected by the device storage controls used by Patternly. Data remaining only on the device is not sent to the Controller unless you create an account and synchronize an allowed record, submit a report, or invoke another network feature.

4. Account and authentication data

For an account, Patternly processes Firebase and Patternly user identifiers, email address, verification state, authentication provider and security timestamps to create and secure the account, authenticate requests, synchronize supported data, recover access and prevent abuse. The legal bases are performance of the service contract and the Controller’s legitimate interest in service security; legal obligations apply where records must be retained. Providing an email address is voluntary, but you cannot create an account or use synchronization without it; without an account you can still learn as a guest.

Google and Firebase process authentication and device-attestation data under their own terms. If and when Sign in with Apple is made available and you choose it, Apple may also process authentication data under its own terms. Under Article 14 GDPR, these providers may be sources from which Patternly receives identity and provider identifiers, an email address and name when returned, and device-attestation or security signals. If you choose Sign in with Apple, Patternly requests email and name scopes and limits use to fields returned for authentication and account operation.

5. Learning and synchronization data

When synchronization is enabled, Patternly sends the selected track and completed learning records such as session summaries, results, answers, review state, versions, timestamps and device or dataset identifiers to the Patternly backend. Active drafts, timers, preferences and notification settings are not synchronized. The purpose and legal basis are providing the account synchronization service and maintaining its integrity.

Learning progress is retained while the account exists and is removed through the account-deletion process, subject to limited deletion evidence described below. Completed synchronization-operation metadata is retained for ${vars.privacy.completedSyncOperationRetentionDays.en} days after completion.

6. Content reports and communications

A content report can include a category, optional free-form description, a random submission identifier, content and package identifiers, route, locale, app build, platform, time and an App Check or device-attestation token. The content-report form does not attach an account or contact email. A free-form description can still contain personal information. The server receives the connection IP address and turns it into a one-way rate-limit identifier used only to limit repeated reports. Do not include passwords or unnecessary sensitive information.

Reports are processed to improve content and protect the reporting channel. The legal basis is the Controller’s legitimate interest under Article 6(1)(f) GDPR in maintaining accurate content and protecting the reporting channel; you may object under Article 21 GDPR. All content reports are retained for ${vars.privacy.contentReportRetentionDays.en} days from receipt. The one-way IP identifier is used to limit how many reports can be sent within ${vars.privacy.reportRateLimitIdentifierRetentionSeconds.en} seconds (one hour). Each newly accepted report that is not a duplicate sets the identifier to expire ${vars.privacy.reportRateLimitIdentifierRetentionSeconds.en} seconds after receipt. Expired records are removed automatically, which may happen with a delay. A locally accepted report is removed after the server confirms receipt. An unconfirmed report in the local outbox is automatically removed after ${vars.privacy.localReportOutboxRetentionDays.en} days.

7. Security and technical data

Patternly uses authentication tokens, App Check or device-attestation signals, request metadata, rate-limit identifiers derived by hashing network or email data, operational logs and security-event records to protect accounts, investigate faults and prevent abuse. Patternly does not use advertising or cross-app tracking SDKs, a general-purpose external product-analytics SDK, or an external crash-reporting SDK. If a subscription is offered, RevenueCat processes purchase history to operate it and provides the Controller with aggregate subscription statistics, as described in section 8.

Operational logs are retained for ${vars.privacy.operationalLogRetentionDays.en} days and security logs for ${vars.privacy.securityLogRetentionDays.en} days. Patternly removes credentials and request contents from production logs. This version no longer creates or copies account recovery codes. A code copied by an earlier version may remain in the system clipboard. If its cleanup marker is still present, Patternly attempts to clear the matching code at the recorded expiry, ${vars.privacy.clipboardRecoveryCodeRetentionMinutes.en} minutes after copying, when the operating system permits. It does not remove content copied later; this is not a guarantee that every historical copy has been erased.

8. Processors, recipients and transfers

Patternly uses the following service providers as processors: ${vars.privacy.activeCloudProcessors.en}. Transactional email is sent through ${vars.privacy.emailDeliveryProvider.en}. The Patternly database and backend are hosted in ${vars.privacy.hostingRegions.en}. Independent controllers that receive data: ${vars.privacy.activeIndependentRecipients.en}. ${vars.privacy.internationalTransferSafeguards.en}

${vars.privacy.revenueCatStatus.en}. If a subscription is offered and you buy it through Google Play, Patternly receives through RevenueCat, linked to your account: the product bought, the entitlement status, information about renewal and expiry, information about cancellation and refunds, and a transaction identifier. Patternly also records your purchase confirmation (Terms version, product, displayed price, language, time, your request to start the service immediately and your acknowledgement that you will lose the right of withdrawal once the service has been fully performed). This data is used to provide Premium and to handle complaints and refunds (Article 6(1)(b) GDPR) and, where tax or accounting law requires records, to keep them (Article 6(1)(c) GDPR). RevenueCat also gives the Controller aggregate subscription statistics, such as the number of active subscriptions; this relies on the Controller’s legitimate interest in understanding how the service is used (Article 6(1)(f) GDPR), and you may object. Retention is described in section 14. Google may independently retain transaction and subscription records. Deleting a Patternly account does not cancel a Google Play subscription or remove records controlled independently by Google. Patternly reviews its processors, recipients and transfer arrangements whenever providers or their processing locations change.

9. Retention and account deletion

Account and synchronized learning data are kept while the account is active, unless a shorter period or an earlier valid request applies. Account deletion removes the account’s data, identity mappings and the authentication account. Earlier content reports linked to the account are detached from it. If you later obtain a subscription through an app store, deleting your account does not by itself cancel that subscription.

After deletion, Patternly keeps a keyed one-way pseudonym (a scrambled marker that cannot be turned back into your identifier without a secret key) solely to prevent accidental restoration of the deleted account, for ${vars.privacy.deletionTombstoneRetentionDays.en} days from the original deletion time, without renewing that period. It remains personal data; it is not anonymous, but the original identifier from the sign-in provider is not kept. Its legal basis is the Controller’s legitimate interest under Article 6(1)(f) GDPR; you may object to this processing under Article 21 GDPR by contacting ${vars.privacy.privacyEmail.en}. A minimal proof of completed deletion, containing an opaque operation and confirmation identifier, date and result, may be retained for ${vars.privacy.deletionEvidenceRetentionMonths.en} calendar months after completion to check the operation using the confirmation number supplied by the user. It contains no learning history. Its legal basis is the Controller’s legitimate interest under Article 6(1)(f) GDPR in being able to show that the deletion was carried out, in line with the accountability principle in Article 5(2) GDPR; you may object to this processing as well. Patternly does not keep a general anti-fraud record after deletion. ${vars.privacy.backupPurgeDisclosure.en}

10. Your rights

Subject to applicable law, you may request access and the information required by Article 15 GDPR, rectification, erasure, restriction, portability, or object to processing based on legitimate interests (see below). Patternly relies on consent only for the app usage totals described in section 13; you can withdraw consent at any time without affecting earlier lawful processing. Contact ${vars.privacy.privacyEmail.en}. Requests are normally free of charge. Patternly may verify identity and must respond within one month; where legally permitted, it may extend by up to two further months after notifying you within the first month and explaining why. Any refusal must be reasoned and explain complaint and court options.

Right to object. You may object at any time, on grounds relating to your particular situation, to processing based on the Controller’s legitimate interests (Article 6(1)(f) GDPR) listed in section 13, in particular: account and service security and the prevention of abuse, content reports, the account-deletion marker, the proof of completed deletion, the record of the Terms version you accepted, evidence kept for legal claims and, if a subscription is offered, aggregate subscription statistics. Write to ${vars.privacy.privacyEmail.en}. Patternly will then stop the processing unless it demonstrates compelling legitimate grounds that override your interests, rights and freedoms, or the processing is needed to establish, exercise or defend legal claims.

Patternly may ask for additional information where it cannot identify you without it, for example when you learn as a guest. You may complain to ${vars.privacy.supervisoryAuthority.en} or another competent authority, and may seek a judicial remedy. Patternly does not make solely automated decisions that produce legal or similarly significant effects.

11. Changes and version evidence

Each published Policy has an effective date and immutable version. Material changes are communicated as required by law. While the account exists, Patternly keeps a record of the language, version, time and scope of what the account user accepted or acknowledged (section 14).

12. Controller details

${vars.privacy.registrationNumber.en}. ${vars.privacy.taxIdentifier.en}. Area where Patternly is offered: ${vars.privacy.distributionTerritories.en}.


13. Processing purposes and legal bases

${vars.privacy.processingRegisterDisclosure.en}

14. Detailed retention periods

${vars.privacy.retentionRegisterDisclosure.en}`,
    pl: String.raw`Polityka prywatności Patternly

Obowiązuje od ${vars.privacy.effectiveDate.pl}. Wersja ${vars.documentVersion.pl}. Niniejsza Polityka wyjaśnia, jak ${vars.privacy.controllerLegalName.pl}, ${vars.privacy.controllerBusinessForm.pl}, pod adresem ${vars.privacy.controllerAddress.pl} („Administrator”) przetwarza dane osobowe w Patternly.

1. Administrator i kontakt

Administrator: ${vars.privacy.controllerLegalName.pl}, ${vars.privacy.controllerBusinessForm.pl}, ${vars.privacy.controllerAddress.pl}. Kontakt w sprawach prywatności: ${vars.privacy.privacyEmail.pl}; telefon: ${vars.privacy.controllerPhone.pl}. ${vars.privacy.dpoContact.pl}.

2. Zakres i zasada wieku

Polityka obejmuje aplikację mobilną, konto i synchronizację, stronę internetową Patternly oraz kanały wsparcia i zgłaszania treści. Nauka jako gość bez konta może być dostępna dla młodszych użytkowników. Samodzielne utworzenie konta i synchronizacja chmurowa są przeznaczone dla osób, które ukończyły 18 lat; Patternly nie udostępnia procesu zgody opiekuna. Strona internetowa Patternly nie używa plików cookie do analityki ani reklamy. Dostawca hostingu przetwarza dane techniczne żądań, takie jak adres IP, aby dostarczać i zabezpieczać strony. Strona usuwania konta, jeśli jest dostępna, loguje Cię (e-mailem i hasłem, przez Google albo, jeśli jest to dostępne, przez Apple) bez zapamiętywania logowania w przeglądarce i zapisuje w przeglądarce jeden wpis techniczny do czasu zakończenia usuwania.

3. Dane na urządzeniu

Tryb gościa i konto mogą zapisywać na urządzeniu identyfikator instalacji i lokalnego zbioru, wybraną ścieżkę, cele, ustawienia, sesje nauki, odpowiedzi, wyniki, kolejkę powtórek, stan odzyskiwania, harmonogram powiadomień i kolejkę raportów. Przypomnienia są lokalne; Patternly nie rejestruje obecnie tokena zdalnych powiadomień.

Lokalne dane nauki są chronione przez mechanizmy pamięci urządzenia używane przez Patternly. Dane pozostające wyłącznie na urządzeniu nie są wysyłane Administratorowi, chyba że utworzysz konto i zsynchronizujesz dozwolony rekord, wyślesz raport lub użyjesz innej funkcji sieciowej.

4. Konto i uwierzytelnianie

Dla konta Patternly przetwarza identyfikatory Firebase i Patternly, adres email, stan weryfikacji, dostawcę logowania i znaczniki czasu związane z bezpieczeństwem w celu utworzenia i zabezpieczenia konta, uwierzytelniania żądań, synchronizacji, odzyskania dostępu i zapobiegania nadużyciom. Podstawą jest wykonanie umowy o usługę i prawnie uzasadniony interes Administratora związany z bezpieczeństwem; obowiązek prawny stosuje się do wymaganych zapisów. Podanie adresu e-mail jest dobrowolne, ale bez niego nie można utworzyć konta ani korzystać z synchronizacji; bez konta nadal możesz uczyć się w trybie gościa.

Google i Firebase przetwarzają dane logowania i atestacji urządzenia na własnych zasadach. Jeżeli logowanie Apple zostanie udostępnione i wybierzesz tę metodę, Apple może również przetwarzać dane logowania na własnych zasadach. Na potrzeby art. 14 RODO dostawcy ci mogą być źródłami, od których Patternly otrzyma identyfikatory tożsamości i dostawcy, adres email i imię, jeśli zostaną zwrócone, oraz sygnały atestacji urządzenia lub bezpieczeństwa. Jeżeli wybierzesz logowanie Apple, Patternly żąda zakresów email i imienia i ogranicza użycie do pól zwróconych dla uwierzytelniania i obsługi konta.

5. Nauka i synchronizacja

Po włączeniu synchronizacji Patternly wysyła do backendu wybraną ścieżkę i ukończone rekordy nauki, takie jak podsumowania sesji, wyniki, odpowiedzi, stan powtórek, wersje, czasy oraz identyfikatory urządzenia lub zbioru. Niedokończone sesje, stopery, preferencje i ustawienia powiadomień nie są synchronizowane. Celem i podstawą jest realizacja usługi synchronizacji konta i zachowanie jej integralności.

Postęp nauki jest przechowywany przez czas istnienia konta i usuwany w procesie usuwania konta, z zastrzeżeniem ograniczonego dowodu usunięcia opisanego niżej. Metadane zakończonych operacji synchronizacji są przechowywane przez ${vars.privacy.completedSyncOperationRetentionDays.pl} dni po ukończeniu.

6. Zgłoszenia treści i komunikacja

Zgłoszenie treści może zawierać kategorię, opcjonalny opis, losowy identyfikator zgłoszenia, identyfikatory treści i pakietu, trasę, język, wersję aplikacji, platformę, czas i token App Check lub atestacji urządzenia. Formularz zgłoszenia treści nie dołącza konta ani kontaktowego adresu email. Swobodny opis nadal może zawierać dane osobowe. Serwer otrzymuje adres IP połączenia i przekształca go w jednokierunkowy identyfikator służący wyłącznie ograniczaniu powtarzanych zgłoszeń. Nie podawaj haseł ani zbędnych informacji wrażliwych.

Zgłoszenia służą poprawie treści i ochronie kanału zgłoszeń. Podstawą jest prawnie uzasadniony interes Administratora z art. 6 ust. 1 lit. f RODO w utrzymaniu poprawności treści i ochronie kanału zgłoszeń; możesz wnieść sprzeciw na podstawie art. 21 RODO. Wszystkie zgłoszenia treści są przechowywane przez ${vars.privacy.contentReportRetentionDays.pl} dni od otrzymania. Jednokierunkowy identyfikator IP służy ograniczeniu liczby zgłoszeń, które można wysłać w ciągu ${vars.privacy.reportRateLimitIdentifierRetentionSeconds.pl} sekund (jednej godziny). Każde nowo przyjęte zgłoszenie, które nie jest duplikatem, ustawia termin wygaśnięcia identyfikatora na ${vars.privacy.reportRateLimitIdentifierRetentionSeconds.pl} sekund od otrzymania. Wygasłe rekordy są usuwane automatycznie, co może nastąpić z opóźnieniem. Zgłoszenie przyjęte lokalnie jest usuwane z urządzenia po potwierdzeniu odbioru przez serwer. Niepotwierdzone zgłoszenie w lokalnej kolejce jest automatycznie usuwane po ${vars.privacy.localReportOutboxRetentionDays.pl} dniach.

7. Bezpieczeństwo i dane techniczne

Patternly wykorzystuje tokeny, App Check lub sygnały atestacji, metadane żądań, identyfikatory limitów utworzone przez hashowanie danych sieciowych lub emaila, logi operacyjne i zdarzenia bezpieczeństwa w celu ochrony kont, diagnostyki i przeciwdziałania nadużyciom. Patternly nie korzysta z SDK reklam ani śledzenia między aplikacjami, ogólnego zewnętrznego SDK analityki produktu ani zewnętrznego SDK raportowania awarii. Jeśli zaoferujemy subskrypcję, RevenueCat przetwarza historię zakupów na potrzeby jej obsługi i udostępnia Administratorowi zbiorcze statystyki subskrypcji, jak opisano w sekcji 8.

Logi operacyjne są przechowywane ${vars.privacy.operationalLogRetentionDays.pl} dni, a bezpieczeństwa ${vars.privacy.securityLogRetentionDays.pl} dni. Patternly usuwa dane dostępowe i treść żądań z logów produkcyjnych. Ta wersja nie tworzy ani nie kopiuje już kodów odzyskiwania konta. Kod skopiowany przez starszą wersję może pozostać w schowku systemowym. Jeśli zachował się jego znacznik czyszczenia, Patternly próbuje usunąć pasujący kod po zapisanym terminie, ${vars.privacy.clipboardRecoveryCodeRetentionMinutes.pl} minut od skopiowania, gdy pozwala na to system operacyjny. Nie usuwa treści skopiowanej później; nie jest to gwarancja usunięcia każdej historycznej kopii.

8. Podmioty przetwarzające, odbiorcy i transfery

Patternly korzysta z następujących usługodawców jako podmiotów przetwarzających: ${vars.privacy.activeCloudProcessors.pl}. Wiadomości transakcyjne są wysyłane przez ${vars.privacy.emailDeliveryProvider.pl}. Baza danych i backend Patternly działają w regionie ${vars.privacy.hostingRegions.pl}. Odrębni administratorzy, którzy otrzymują dane: ${vars.privacy.activeIndependentRecipients.pl}. ${vars.privacy.internationalTransferSafeguards.pl}

${vars.privacy.revenueCatStatus.pl}. Jeśli zaoferujemy subskrypcję i kupisz ją przez Google Play, Patternly otrzyma za pośrednictwem RevenueCat, w powiązaniu z Twoim kontem: kupiony produkt, stan uprawnienia, informacje o odnowieniu i wygaśnięciu, informacje o anulowaniu i zwrocie oraz identyfikator transakcji. Patternly zapisuje też Twoje potwierdzenie zakupu (wersję Warunków, produkt, wyświetloną cenę, język, czas, Twoje żądanie natychmiastowego rozpoczęcia świadczenia oraz potwierdzenie, że po pełnym wykonaniu usługi stracisz prawo odstąpienia). Dane te służą do świadczenia Premium oraz obsługi reklamacji i zwrotów (art. 6 ust. 1 lit. b RODO), a jeśli przepisy podatkowe lub rachunkowe wymagają dokumentacji, także do jej prowadzenia (art. 6 ust. 1 lit. c RODO). RevenueCat udostępnia też Administratorowi zbiorcze statystyki subskrypcji, na przykład liczbę aktywnych subskrypcji; podstawą jest prawnie uzasadniony interes Administratora polegający na ocenie korzystania z usługi (art. 6 ust. 1 lit. f RODO) i możesz wnieść sprzeciw. Okresy przechowywania opisuje sekcja 14. Google może niezależnie przechowywać dane transakcji i subskrypcji. Usunięcie konta Patternly nie anuluje subskrypcji Google Play ani nie usuwa danych, którymi niezależnie administruje Google. Patternly przegląda podmioty przetwarzające, odbiorców i transfery po każdej zmianie dostawcy lub miejsca przetwarzania.

9. Retencja i usunięcie konta

Dane konta i zsynchronizowanej nauki są przechowywane podczas aktywności konta, chyba że obowiązuje krótszy termin lub ważne wcześniejsze żądanie. Usunięcie konta usuwa dane konta, mapowania tożsamości i konto uwierzytelniania. Starsze zgłoszenia treści powiązane z kontem są od niego odłączane. Jeżeli później uzyskasz subskrypcję przez sklep z aplikacjami, usunięcie konta samo jej nie anuluje.

Po usunięciu konta Patternly przechowuje jednokierunkowy pseudonim utworzony z użyciem tajnego klucza (przekształcony znacznik, którego bez tego klucza nie da się zamienić z powrotem na Twój identyfikator) wyłącznie po to, aby zapobiec przypadkowemu odtworzeniu usuniętego konta, przez ${vars.privacy.deletionTombstoneRetentionDays.pl} dni od pierwotnego czasu usunięcia, bez odnawiania tego okresu. Nadal jest to dana osobowa, a nie dana anonimowa, ale pierwotny identyfikator od dostawcy logowania nie jest przechowywany. Podstawą jest prawnie uzasadniony interes Administratora z art. 6 ust. 1 lit. f RODO; wobec tego przetwarzania możesz wnieść sprzeciw na podstawie art. 21 RODO, pisząc na ${vars.privacy.privacyEmail.pl}. Minimalny dowód ukończenia usunięcia, obejmujący techniczny identyfikator operacji i numer potwierdzenia, datę oraz wynik, może być przechowywany przez ${vars.privacy.deletionEvidenceRetentionMonths.pl} miesięcy kalendarzowych od ukończenia, aby można było sprawdzić operację po numerze potwierdzenia podanym przez użytkownika. Nie zawiera historii nauki. Podstawą jest prawnie uzasadniony interes Administratora z art. 6 ust. 1 lit. f RODO polegający na możliwości wykazania, że usunięcie zostało wykonane, zgodnie z zasadą rozliczalności z art. 5 ust. 2 RODO; również wobec tego przetwarzania możesz wnieść sprzeciw. Patternly nie przechowuje po usunięciu konta ogólnego zapisu służącego zapobieganiu oszustwom. ${vars.privacy.backupPurgeDisclosure.pl}

10. Twoje prawa

W zakresie właściwego prawa możesz żądać dostępu wraz z informacjami z art. 15 RODO, sprostowania, usunięcia, ograniczenia, przenoszenia danych lub sprzeciwić się przetwarzaniu opartemu na prawnie uzasadnionym interesie (zob. niżej). Patternly opiera na zgodzie wyłącznie statystyki użycia aplikacji opisane w sekcji 13; zgodę możesz wycofać w każdej chwili, bez wpływu na wcześniejsze zgodne z prawem przetwarzanie. Napisz na ${vars.privacy.privacyEmail.pl}. Żądania są co do zasady bezpłatne. Patternly może zweryfikować tożsamość i musi odpowiedzieć w ciągu miesiąca; gdy prawo pozwala, może przedłużyć termin maksymalnie o dwa miesiące, informując o tym i powodach w pierwszym miesiącu. Odmowa musi mieć uzasadnienie i wskazywać środki skargi oraz ochrony sądowej.

Prawo sprzeciwu. W każdej chwili możesz wnieść sprzeciw, z przyczyn związanych z Twoją szczególną sytuacją, wobec przetwarzania opartego na prawnie uzasadnionym interesie Administratora (art. 6 ust. 1 lit. f RODO), wymienionego w sekcji 13, w szczególności: bezpieczeństwa konta i usługi oraz zapobiegania nadużyciom, zgłoszeń treści, znacznika usunięcia konta, dowodu ukończenia usunięcia, zapisu zaakceptowanej wersji Warunków, dowodów przechowywanych na potrzeby roszczeń oraz, jeśli zaoferujemy subskrypcję, zbiorczych statystyk subskrypcji. Napisz na ${vars.privacy.privacyEmail.pl}. Patternly zaprzestanie wtedy przetwarzania, chyba że wykaże istnienie ważnych prawnie uzasadnionych podstaw, nadrzędnych wobec Twoich interesów, praw i wolności, albo przetwarzanie jest niezbędne do ustalenia, dochodzenia lub obrony roszczeń.

Patternly może poprosić o dodatkowe informacje, jeśli bez nich nie jest w stanie Cię zidentyfikować, na przykład gdy uczysz się w trybie gościa. Możesz złożyć skargę do ${vars.privacy.supervisoryAuthority.pl} lub innego właściwego organu oraz skorzystać z drogi sądowej. Patternly nie podejmuje wyłącznie zautomatyzowanych decyzji wywołujących skutki prawne lub podobnie istotne.

11. Zmiany i dowód wersji

Każda opublikowana Polityka ma datę i niezmienną wersję. Istotne zmiany są komunikowane zgodnie z prawem. Przez czas istnienia konta Patternly przechowuje zapis języka, wersji, czasu i zakresu tego, co użytkownik konta zaakceptował lub przyjął do wiadomości (sekcja 14).

12. Dane Administratora

${vars.privacy.registrationNumber.pl}. ${vars.privacy.taxIdentifier.pl}. Obszar, w którym Patternly jest oferowane: ${vars.privacy.distributionTerritories.pl}.


13. Cele i podstawy przetwarzania

${vars.privacy.processingRegisterDisclosure.pl}

14. Szczegółowe okresy retencji

${vars.privacy.retentionRegisterDisclosure.pl}`,
  });
}

export const privacyPolicy = renderPrivacyPolicy(legalVariables);
