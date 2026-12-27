import { legalVariables, type LegalVariables } from "./legalVariables";

export function renderTermsOfService(vars: LegalVariables) {
  return Object.freeze({
    en: String.raw`Patternly Terms of Service

Effective ${vars.terms.effectiveDate.en}. Version ${vars.documentVersion.en}. These Terms are the agreement between you and the operator of Patternly (the “Operator”) for your use of Patternly. The Operator is ${vars.terms.operatorLegalName.en}, ${vars.terms.operatorBusinessForm.en}, ${vars.terms.operatorRegisteredAddress.en}.

1. Accepting these Terms

By creating an account or otherwise using account-based Patternly services, you agree to these Terms and acknowledge the separate Privacy Policy. If you do not agree, do not create an account. Guest use that does not require acceptance remains subject to applicable law and the rules needed to operate the app safely.

2. Eligibility

You must be at least ${vars.terms.minimumUserAge.en} years old to create an account. Patternly has no parent-or-guardian consent process, so younger users cannot create an account. The age rule applies to ${vars.terms.minimumUserAgeScope.en}. You must provide accurate account information and keep your access credentials secure.

3. The service

Patternly is an independent learning tool for practice in technical interviews and certification-related topics. It is not an official certification provider, examination authority, recruiter, school, or guarantee of employment, examination results, or professional competence.

Features and content may change as the service improves. Material changes that affect an active paid service or your legal rights will be communicated as required by applicable law.

4. Guest use and accounts

Some features can be used as a guest and store data on the device. An account can enable recovery and synchronization of supported data. You are responsible for activity on your account that results from your own failure to keep your access credentials secure. You are not responsible for activity by a third party that you could not have prevented with reasonable care. Report unauthorized access without delay.

The account service agreement is concluded for an indefinite period and continues until you or the Operator terminates it in accordance with these Terms. Deleting your Patternly account terminates the account contract. If you later purchase a subscription through Google Play, deleting your Patternly account does not by itself cancel that subscription.

You can delete your account through the available in-app deletion flow. The Privacy Policy explains the data affected, retention rules, and limits of deletion.

5. App and content license

For the duration of the contract, the Operator grants you a personal, non-exclusive and non-transferable right to use the service and its content for your own learning, subject to these Terms and applicable law. Patternly and its original content remain protected by intellectual-property law.

For an app obtained through Apple, the Apple Standard Licensed Application End User License Agreement applies separately to the app license, unless the Operator provides its own license agreement for the app in the App Store. These Terms govern the Patternly service and do not replace mandatory Apple terms.

6. Acceptable use

Do not misuse the service, interfere with its security or operation, access another person’s account, automate access outside supported functionality, circumvent access controls, extract or redistribute substantial parts of the content, or use Patternly in violation of law or third-party rights.

You may quote limited portions where permitted by law, but you may not republish the question bank or sell access to Patternly content without written permission.


7. Premium and subscriptions

New Premium purchases are currently disabled, so there is no current paid offer. If purchases are enabled later, the intended offer is ${vars.terms.premiumProductName.en} (product identifier ${vars.terms.premiumProductIdentifier.en}), a monthly automatically renewing digital service with no trial period. The planned price in Poland, including applicable taxes, is ${vars.terms.premiumPriceIncludingTaxes.en} for ${vars.terms.premiumBillingPeriod.en}, and each renewal is planned at ${vars.terms.premiumRenewalPriceIncludingTaxes.en} for ${vars.terms.premiumBillingPeriod.en}. These prices are plans, not a current offer; prices for other countries are not confirmed. Before you can buy, the purchase screen will show the seller, the current price for your country, the renewal period, what Premium includes, how and when you pay, when the service starts, and that placing the order creates an obligation to pay. ${vars.terms.premiumServiceScope.en}

${vars.terms.merchantOfRecord.en}. If a subscription is later made available and purchased through Google Play, Google provides that store's payment and subscription-management channel; this does not remove the Operator’s responsibility for Patternly’s conformity or your statutory claims against the responsible trader.

Any subscription will renew only on terms clearly displayed before purchase. If you later purchase one through Google Play, you can stop future renewals through your Google Play subscription settings, and deleting the app or your Patternly account does not cancel that Google Play subscription. A material price increase is never accepted merely by continuing to use Patternly; it requires the legally applicable affirmative-consent, re-purchase, or renewal mechanism.

If you later purchase a subscription through Google Play, Google may process transaction refunds through its platform. You may still direct complaints about Patternly’s service, conformity, or statutory consumer remedies to the Operator.

Premium access starts immediately after purchase only if you expressly ask, in a separate step, for the service to begin before the 14-day withdrawal period ends; this choice is never preselected. If you withdraw after the service has begun, you may have to pay a proportionate amount for the service supplied until withdrawal, where mandatory law permits it. In the same step you also acknowledge that you lose your right of withdrawal once the service has been fully provided. Merely starting the service does not end this right. In all other respects your statutory right of withdrawal is unchanged. You can submit a complaint at any time; the 14-day period does not limit complaints.



8. Availability and changes

The Operator aims to keep Patternly available but does not promise uninterrupted or error-free access. Maintenance, security incidents, provider outages, device limitations, or legal requirements may interrupt features. Offline and synchronized data may not always have identical availability.

If a paid feature is materially discontinued, the Operator will provide any remedy required by applicable consumer law and the purchase platform’s rules.

9. Reports and communications

If you submit a content report or support message, you confirm that it is lawful and does not knowingly include material you have no right to share. You keep rights in your message and allow the Operator to use it only as needed to review the report, support you, protect the service, and meet legal obligations. The Privacy Policy explains associated data processing.

10. Suspension and termination

You may stop using Patternly and delete your account at any time. If a platform subscription is made available later, you may need to cancel it separately through that platform. The Operator may proportionately restrict access only for a material breach, a verified security threat, unlawful use, non-payment, or a binding legal requirement. The Operator may terminate the account contract only for a material breach that you have not remedied after notice, for unlawful use, or because the Patternly service is being discontinued. The Operator will give you at least 30 days’ notice on a durable medium, unless the law requires it to act sooner, and will refund any amount paid for the period after termination.

Except where immediate action is necessary to prevent harm or comply with law, the Operator will explain the reason, give reasonable prior notice and an opportunity to remedy the breach. You may appeal through ${vars.terms.complaintEmail.en}. Access will be restored when the ground ends. Suspension does not remove statutory conformity, refund, data-return, complaint, or cancellation rights. If you later purchase a Google Play subscription, suspension does not by itself cancel its future renewals.

11. Responsibility and statutory rights

Patternly provides learning support, not professional, employment, examination, legal, financial, or other regulated advice. You remain responsible for decisions made using the service and for checking requirements with the relevant official authority.

The Operator does not generally exclude or cap responsibility owed under mandatory law. Nothing in these Terms restricts rights concerning conformity of digital services, required updates, price reduction, withdrawal, termination, refund, complaint handling, personal injury, intent, gross negligence, or any other liability that cannot lawfully be limited.

12. Third-party services

Patternly may rely on Google, authentication, hosting, notification, and billing providers. Their own terms may govern your relationship with them. References to certification providers and technology owners identify learning topics and do not imply sponsorship or endorsement.

13. Governing law and disputes

These Terms are governed by ${vars.terms.governingLaw.en}. If you are a consumer habitually resident in another country of the European Economic Area, this choice of law does not deprive you of the protection given by the mandatory provisions of the law of that country. Jurisdiction is determined by ${vars.terms.competentCourts.en}, without depriving you of mandatory consumer protections or the right to bring a claim before a court available under applicable law in your place of residence.

Before filing a formal claim, you may contact the Operator so the issue can be reviewed. This does not limit statutory complaint, regulatory, alternative-dispute-resolution, or court rights.

14. Changes to the service, price, and Terms

The Operator may change the digital service without extra cost only for a valid reason stated here: legal compliance, security, interoperability, correcting defects, or improving functions without reducing the contracted paid-service scope. A negatively affecting change will be explained on a durable medium at least 30 days in advance, unless an immediate change is strictly required by law or an urgent security threat.

If such a change negatively affects your access to or use of the service, and the effect is more than minor, you may terminate the contract free of charge within 30 days after receiving the notice or after the change, whichever is later, unless the Operator lets you keep the unchanged, conforming version at no additional cost. Material price changes require the applicable affirmative-consent, re-purchase, or renewal process; continued use is not silent consent.

The Operator may change these Terms only for one of these reasons: a change in the law, or a binding decision of an authority or court, that affects the service; a change in how the service works or in the features it offers; a change of providers or sales channels; security or the prevention of abuse; or the correction of errors and unclear wording. The Operator will tell you about the new version by email or in the app, on a durable medium, at least 14 days before it takes effect, with a summary of the changes. If you do not accept the new version, you may terminate the contract before it takes effect by deleting your account and, if you have a subscription, cancelling its renewal. The version you accepted remains available to you on a durable medium.

15. Contract formation and durable record

Before you create an account or make a purchase, these Terms and the required pre-contract information are available free of charge in a form you can save. The contract is concluded when you take an unambiguous action accepting the identified version. Any paid order button states that placing the order creates an obligation to pay.

The Operator confirms a purchase on a durable medium and keeps a record of the Terms version, offer, price, renewal conditions, time, language and consents associated with the transaction.

16. Technical requirements

${vars.terms.technicalRequirements.en}. Internet access is required for account authentication, synchronization, and communications with the Operator. If store purchases are enabled, internet access will also be required to purchase or restore them. Supported offline features may remain limited to data already available on the device.

${vars.terms.supportCommitment.en}. Required security and conformity updates will be supplied for the period required by the contract and mandatory law.

17. Consumer withdrawal

If you are an eligible consumer, you generally have 14 days to withdraw from a distance contract without giving a reason. Send an unambiguous statement to ${vars.terms.withdrawalEmail.en} or the Operator’s postal address before the deadline. You may state: ‘I hereby withdraw from the contract for [service], ordered on [date], name, address, date and signature if sent on paper.’ This model is optional.

18. Digital-service conformity

Patternly must conform to its description, agreed paid-service scope, functionality, compatibility, accessibility, continuity, security, and updates that you can reasonably expect under the contract and mandatory law. If it does not, notify ${vars.terms.complaintEmail.en}. You may require conformity within a reasonable time and without significant inconvenience.

Where statutory conditions are met, you may seek a proportionate price reduction or terminate and obtain the applicable refund from the responsible trader. If you purchased through Google Play, its transaction tools do not replace these remedies.

19. Complaints

Submit a complaint to ${vars.terms.complaintEmail.en} or the Operator’s postal address. Identify the account or transaction where possible, describe the issue and requested remedy, and avoid sending passwords. The Operator will confirm receipt on a durable medium and answer within 14 days from receipt unless a shorter mandatory period applies. The 14-day response period is not a deadline for submitting a complaint.

20. Data after termination

Where applicable law gives you a right to retrieve non-personal content you supplied or created, request it through ${vars.terms.complaintEmail.en}. The Operator provides the applicable content free of charge, without hindrance, within a reasonable time and in a commonly used machine-readable format, subject to statutory exceptions.

21. Out-of-court dispute resolution

This section concerns the out-of-court resolution of consumer disputes (alternative dispute resolution, ADR). ${vars.terms.adrPosition.en}. ${vars.terms.adrEntity.en}. This does not restrict your right to contact a consumer authority or a court.

22. Operator and contact

Operator: ${vars.terms.operatorLegalName.en}, ${vars.terms.operatorBusinessForm.en}. Address: ${vars.terms.operatorRegisteredAddress.en}. Email: ${vars.terms.operatorEmail.en}. Phone: ${vars.terms.operatorPhone.en}.

Area where Patternly is offered: ${vars.terms.distributionTerritories.en}. ${vars.terms.operatorRegistrationNumber.en}. ${vars.terms.operatorTaxIdentifier.en}.`,
    pl: String.raw`Warunki korzystania z Patternly

Obowiązują od ${vars.terms.effectiveDate.pl}. Wersja ${vars.documentVersion.pl}. Niniejsze Warunki stanowią umowę między Tobą a operatorem Patternly („Operator”), dotyczącą korzystania z Patternly. Operatorem jest: ${vars.terms.operatorLegalName.pl}, ${vars.terms.operatorBusinessForm.pl}, adres: ${vars.terms.operatorRegisteredAddress.pl}.

1. Akceptacja Warunków

Tworząc konto lub korzystając z usług Patternly powiązanych z kontem, akceptujesz niniejsze Warunki i przyjmujesz do wiadomości odrębną Politykę prywatności. Jeśli ich nie akceptujesz, nie twórz konta. Korzystanie jako gość bez wymaganej akceptacji nadal podlega właściwemu prawu i zasadom niezbędnym do bezpiecznego działania aplikacji.

2. Uprawnienie do korzystania

Aby utworzyć konto, musisz mieć ukończone ${vars.terms.minimumUserAge.pl} lat. Patternly nie udostępnia procesu zgody rodzica lub opiekuna, dlatego młodsze osoby nie mogą utworzyć konta. Zasada wieku dotyczy ${vars.terms.minimumUserAgeScope.pl}. Podawaj prawdziwe dane konta i chroń dane dostępowe.

3. Usługa

Patternly jest niezależnym narzędziem do nauki i ćwiczeń związanych z rozmowami technicznymi oraz tematami certyfikacyjnymi. Nie jest oficjalnym dostawcą certyfikacji, organem egzaminacyjnym, rekruterem ani szkołą i nie gwarantuje zatrudnienia, wyniku egzaminu ani kompetencji zawodowych.

Funkcje i treści mogą się zmieniać wraz z rozwojem usługi. Istotne zmiany wpływające na aktywną usługę płatną lub Twoje prawa zostaną zakomunikowane w zakresie wymaganym przez właściwe prawo.

4. Gość i konto

Z części funkcji można korzystać jako gość, zapisując dane na urządzeniu. Konto może umożliwiać odzyskiwanie i synchronizację obsługiwanych danych. Odpowiadasz za działania na Twoim koncie, które wynikają z niezachowania przez Ciebie poufności danych dostępowych. Nie odpowiadasz za działania osób trzecich, którym nie można było zapobiec mimo zachowania przez Ciebie należytej staranności. Nieuprawniony dostęp zgłoś niezwłocznie.

Umowa dotycząca usługi konta jest zawierana na czas nieoznaczony i trwa do jej rozwiązania przez Ciebie albo Operatora zgodnie z niniejszymi Warunkami. Usunięcie konta Patternly rozwiązuje umowę dotyczącą konta. Jeżeli później kupisz subskrypcję przez Google Play, usunięcie konta Patternly samo jej nie anuluje.

Możesz usunąć konto za pomocą funkcji usuwania konta w aplikacji. Polityka prywatności opisuje zakres danych, okresy przechowywania i ograniczenia usuwania.

5. Licencja na aplikację i treści

Operator udziela Ci na czas trwania umowy osobistego, niewyłącznego i niezbywalnego prawa do korzystania z usługi i jej treści na własne potrzeby edukacyjne, zgodnie z Warunkami i prawem. Patternly i jego oryginalne treści podlegają ochronie własności intelektualnej.

Dla aplikacji pobranej przez Apple standardowa umowa licencyjna Apple dotycząca aplikacji obowiązuje odrębnie, chyba że Operator udostępni w App Store własną umowę licencyjną aplikacji. Niniejsze Warunki regulują usługę Patternly i nie zastępują obowiązkowych warunków Apple.

6. Dozwolone korzystanie

Nie nadużywaj usługi, nie zakłócaj jej bezpieczeństwa ani działania, nie uzyskuj dostępu do cudzego konta, nie automatyzuj dostępu poza obsługiwanymi funkcjami, nie obchodź zabezpieczeń, nie pozyskuj ani nie rozpowszechniaj istotnych części treści oraz nie używaj Patternly niezgodnie z prawem lub prawami osób trzecich.

Możesz cytować ograniczone fragmenty, jeżeli pozwala na to prawo, ale bez pisemnej zgody nie możesz publikować ponownie banku pytań ani sprzedawać dostępu do treści Patternly.


7. Premium i subskrypcje

Nowe zakupy Premium są obecnie wyłączone, więc nie ma obecnej płatnej oferty. Jeżeli zakupy zostaną później włączone, zamierzoną ofertą będzie ${vars.terms.premiumProductName.pl} (identyfikator produktu ${vars.terms.premiumProductIdentifier.pl}), miesięczna usługa cyfrowa odnawiana automatycznie, bez okresu próbnego. Planowana cena w Polsce, z podatkami, wynosi ${vars.terms.premiumPriceIncludingTaxes.pl} za ${vars.terms.premiumBillingPeriod.pl}, a każde odnowienie ma kosztować ${vars.terms.premiumRenewalPriceIncludingTaxes.pl} za ${vars.terms.premiumBillingPeriod.pl}. Są to ceny planowane, a nie obecna oferta; ceny w innych krajach nie są potwierdzone. Zanim będzie można kupić, ekran zakupu pokaże sprzedawcę, aktualną cenę dla Twojego kraju, okres odnowienia, zakres Premium, sposób i termin płatności, moment rozpoczęcia świadczenia oraz informację, że zamówienie wiąże się z obowiązkiem zapłaty. ${vars.terms.premiumServiceScope.pl}

${vars.terms.merchantOfRecord.pl}. Jeżeli subskrypcja zostanie później udostępniona i kupiona przez Google Play, Google zapewnia kanał płatności i zarządzania subskrypcją w tym sklepie; nie znosi to odpowiedzialności Operatora za zgodność Patternly ani Twoich ustawowych roszczeń wobec właściwego przedsiębiorcy.

Każda subskrypcja będzie odnawiana wyłącznie na warunkach jasno przedstawionych przed zakupem. Jeżeli później kupisz subskrypcję przez Google Play, przyszłe odnowienia możesz zatrzymać w ustawieniach subskrypcji Google Play, a usunięcie aplikacji lub konta Patternly samo nie anuluje tej subskrypcji. Istotna podwyżka ceny nie może zostać zaakceptowana przez samo dalsze korzystanie; wymaga właściwego mechanizmu wyraźnej zgody, ponownego zakupu albo odnowienia.

Jeżeli później kupisz subskrypcję przez Google Play, Google może obsługiwać zwroty transakcji przez tę platformę. Reklamacje dotyczące usługi Patternly, jej zgodności i ustawowych środków możesz nadal kierować do Operatora.

Dostęp Premium rozpoczyna się natychmiast po zakupie tylko wtedy, gdy w odrębnym kroku wyraźnie zażądasz rozpoczęcia świadczenia przed upływem 14-dniowego terminu na odstąpienie od umowy; ten wybór nigdy nie jest zaznaczony domyślnie. Jeśli odstąpisz od umowy po rozpoczęciu świadczenia, może powstać obowiązek zapłaty proporcjonalnej kwoty za usługę spełnioną do chwili odstąpienia, jeżeli pozwalają na to bezwzględnie obowiązujące przepisy. W tym samym kroku potwierdzasz też, że wiesz, że po pełnym wykonaniu usługi stracisz prawo odstąpienia. Samo rozpoczęcie świadczenia nie odbiera Ci tego prawa. W pozostałym zakresie Twoje ustawowe prawo odstąpienia od umowy pozostaje bez zmian. Reklamację możesz złożyć w każdym czasie; termin 14 dni nie ogranicza reklamacji.



8. Dostępność i zmiany

Operator dąży do utrzymania dostępności Patternly, ale nie gwarantuje nieprzerwanego ani bezbłędnego działania. Konserwacja, incydenty bezpieczeństwa, awarie dostawców, ograniczenia urządzenia lub wymogi prawne mogą czasowo ograniczyć funkcje. Dane offline i zsynchronizowane mogą nie być zawsze dostępne w identycznym zakresie.

Jeżeli płatna funkcja zostanie istotnie wycofana, Operator zapewni rozwiązanie wymagane przez właściwe prawo konsumenckie i zasady platformy zakupu.

9. Zgłoszenia i komunikacja

Wysyłając zgłoszenie treści lub wiadomość do pomocy, potwierdzasz, że jest zgodna z prawem i nie zawiera świadomie materiałów, których nie masz prawa udostępnić. Zachowujesz prawa do wiadomości i zezwalasz Operatorowi użyć jej wyłącznie w zakresie potrzebnym do rozpatrzenia zgłoszenia, udzielenia pomocy, ochrony usługi i wykonania obowiązków prawnych. Powiązane przetwarzanie danych opisuje Polityka prywatności.

10. Ograniczenie i zakończenie dostępu

Możesz w każdej chwili przestać korzystać z Patternly i usunąć konto. Jeżeli subskrypcja w sklepie zostanie udostępniona w przyszłości, może być konieczne osobne anulowanie jej przez ten sklep. Operator może proporcjonalnie ograniczyć dostęp wyłącznie z powodu istotnego naruszenia, potwierdzonego zagrożenia bezpieczeństwa, bezprawnego użycia, braku płatności lub wiążącego wymogu prawnego. Operator może wypowiedzieć umowę dotyczącą konta wyłącznie z powodu istotnego naruszenia, którego nie usunięto mimo wezwania, bezprawnego korzystania z usługi albo zakończenia świadczenia usługi Patternly. Operator zawiadomi Cię o tym na trwałym nośniku z co najmniej 30-dniowym wyprzedzeniem, chyba że prawo wymaga wcześniejszego działania, i zwróci kwotę zapłaconą za okres po rozwiązaniu umowy.

Poza sytuacją wymagającą natychmiastowej reakcji dla zapobieżenia szkodzie lub wykonania prawa Operator wyjaśni powód, uprzedzi z rozsądnym wyprzedzeniem i umożliwi usunięcie naruszenia. Odwołanie można wysłać na ${vars.terms.complaintEmail.pl}. Dostęp zostanie przywrócony po ustaniu podstawy. Zawieszenie nie usuwa ustawowych praw do zgodności, zwrotu, odzyskania danych, reklamacji ani anulowania. Jeżeli później kupisz subskrypcję przez Google Play, zawieszenie samo nie zatrzymuje jej przyszłych odnowień.

11. Odpowiedzialność i prawa ustawowe

Patternly wspiera naukę, ale nie świadczy porad zawodowych, rekrutacyjnych, egzaminacyjnych, prawnych, finansowych ani innych usług regulowanych. Odpowiadasz za decyzje podjęte na podstawie usługi i sprawdzenie wymagań u właściwego oficjalnego podmiotu.

Operator nie wyłącza ani ogólnie nie ogranicza odpowiedzialności wynikającej z bezwzględnie obowiązującego prawa. Warunki nie ograniczają praw dotyczących zgodności usługi cyfrowej, aktualizacji, obniżenia ceny, odstąpienia, rozwiązania, zwrotu, reklamacji, szkody na osobie, winy umyślnej, rażącego niedbalstwa ani innych podstaw niewyłączalnych.

12. Usługi podmiotów trzecich

Patternly może korzystać z Google oraz dostawców uwierzytelniania, hostingu, powiadomień i rozliczeń. Relację z nimi mogą regulować ich własne warunki. Odwołania do dostawców certyfikacji i właścicieli technologii identyfikują temat nauki i nie oznaczają sponsorowania ani rekomendacji.

13. Prawo właściwe i spory

Warunki podlegają ${vars.terms.governingLaw.pl}. Jeżeli jesteś konsumentem i masz miejsce zwykłego pobytu w innym państwie Europejskiego Obszaru Gospodarczego, wybór prawa nie pozbawia Cię ochrony, którą zapewniają Ci przepisy bezwzględnie obowiązujące w tym państwie. Jurysdykcję i właściwość sądów ustala się na podstawie ${vars.terms.competentCourts.pl}, bez pozbawiania Cię bezwzględnej ochrony konsumenckiej ani prawa do wniesienia sprawy przed sąd dostępny zgodnie z właściwym prawem w miejscu Twojego zamieszkania.

Przed formalnym zgłoszeniem roszczenia możesz skontaktować się z Operatorem, aby umożliwić rozpatrzenie sprawy. Nie ogranicza to ustawowego prawa do złożenia reklamacji, zwrócenia się do właściwego organu, skorzystania z pozasądowego rozwiązywania sporów ani wystąpienia do sądu.

14. Zmiany usługi, ceny i Warunków

Operator może zmienić usługę cyfrową bez dodatkowego kosztu wyłącznie z ważnego powodu wskazanego tutaj: zgodność z prawem, bezpieczeństwo, interoperacyjność, usunięcie błędów albo ulepszenie bez ograniczenia umówionego zakresu usługi płatnej. Zmiana wpływająca negatywnie zostanie wyjaśniona na trwałym nośniku co najmniej 30 dni wcześniej, chyba że natychmiastowej zmiany bezwzględnie wymaga prawo lub pilne zagrożenie bezpieczeństwa.

Jeżeli taka zmiana istotnie i negatywnie wpływa na Twój dostęp do usługi lub korzystanie z niej, możesz wypowiedzieć umowę bez zachowania terminu wypowiedzenia i bez opłat w ciągu 30 dni od otrzymania informacji o zmianie albo od dokonania zmiany — zależnie od tego, co nastąpi później — chyba że Operator zapewni Ci bez dodatkowych kosztów zachowanie usługi w stanie niezmienionym i zgodnym z umową. Istotna zmiana ceny wymaga właściwego mechanizmu wyraźnej zgody, ponownego zakupu albo odnowienia; dalsze korzystanie nie jest milczącą zgodą.

Operator może zmienić Warunki wyłącznie z jednego z następujących powodów: zmiana przepisów albo wiążąca decyzja organu lub sądu, która wpływa na usługę; zmiana sposobu działania usługi lub zakresu jej funkcji; zmiana dostawców lub kanałów sprzedaży; bezpieczeństwo lub zapobieganie nadużyciom; poprawienie błędów i niejasnych sformułowań. O nowej wersji Operator zawiadomi Cię e-mailem lub w aplikacji, na trwałym nośniku, co najmniej 14 dni przed jej wejściem w życie, wraz z podsumowaniem zmian. Jeśli nie akceptujesz nowej wersji, możesz przed jej wejściem w życie wypowiedzieć umowę, usuwając konto i — jeśli masz subskrypcję — anulując jej odnowienie. Zaakceptowana przez Ciebie wersja pozostaje dla Ciebie dostępna na trwałym nośniku.

15. Zawarcie umowy i trwały zapis

Przed utworzeniem konta lub zakupem Warunki i wymagane informacje przedumowne są dostępne bezpłatnie, w formie umożliwiającej ich zapisanie. Umowa zostaje zawarta z chwilą jednoznacznego działania, którym akceptujesz wskazaną wersję. Przycisk płatnego zamówienia informuje, że zamówienie wiąże się z obowiązkiem zapłaty.

Operator potwierdza zakup na trwałym nośniku i przechowuje zapis wersji Warunków, oferty, ceny, warunków odnowienia, czasu, języka i zgód związanych z transakcją.

16. Wymagania techniczne

${vars.terms.technicalRequirements.pl}. Internet jest wymagany do uwierzytelniania konta, synchronizacji i kontaktu z Operatorem. Jeżeli zakupy w sklepie zostaną włączone, internet będzie także wymagany do ich dokonania lub odtworzenia. Obsługiwane funkcje offline mogą ograniczać się do danych dostępnych już na urządzeniu.

${vars.terms.supportCommitment.pl}. Aktualizacje bezpieczeństwa i zgodności będą dostarczane przez okres wymagany umową i bezwzględnie obowiązującym prawem.

17. Odstąpienie konsumenta

Jeśli jesteś uprawnionym konsumentem, co do zasady masz 14 dni na odstąpienie od umowy zawartej na odległość bez podania przyczyny. Przed terminem wyślij jednoznaczne oświadczenie na ${vars.terms.withdrawalEmail.pl} lub adres pocztowy Operatora. Możesz użyć treści: „Niniejszym odstępuję od umowy dotyczącej [usługi], zamówionej [data], imię i nazwisko, adres, data i podpis w przypadku wersji papierowej”. Wzór nie jest obowiązkowy.

18. Zgodność usługi cyfrowej

Patternly musi być zgodne z opisem, umówionym zakresem usługi płatnej, funkcjonalnością, kompatybilnością, dostępnością, ciągłością, bezpieczeństwem i aktualizacjami, których można rozsądnie oczekiwać na podstawie umowy i prawa. Brak zgodności zgłoś na ${vars.terms.complaintEmail.pl}. Możesz żądać doprowadzenia do zgodności w rozsądnym czasie i bez nadmiernych niedogodności.

Po spełnieniu ustawowych przesłanek możesz żądać proporcjonalnego obniżenia ceny albo odstąpić od umowy i otrzymać należny zwrot od właściwego przedsiębiorcy. Jeżeli kupisz przez Google Play, jego narzędzia transakcyjne nie zastępują tych środków.

19. Reklamacje

Reklamację wyślij na ${vars.terms.complaintEmail.pl} lub adres pocztowy Operatora. W miarę możliwości wskaż konto lub transakcję, opisz problem i żądane rozwiązanie; nie wysyłaj hasła. Operator potwierdzi odbiór na trwałym nośniku i odpowie w ciągu 14 dni od otrzymania, chyba że obowiązuje krótszy termin. Termin odpowiedzi 14 dni nie jest terminem na złożenie reklamacji.

20. Dane po zakończeniu umowy

Jeżeli właściwe prawo daje Ci prawo odzyskania nieosobowych treści dostarczonych lub utworzonych przez Ciebie, złóż wniosek przez ${vars.terms.complaintEmail.pl}. Operator udostępnia właściwe treści bezpłatnie, bez przeszkód, w rozsądnym czasie i powszechnie używanym formacie do odczytu maszynowego, z uwzględnieniem wyjątków ustawowych.

21. Pozasądowe rozstrzyganie sporów

Sekcja dotyczy pozasądowego rozwiązywania sporów konsumenckich. ${vars.terms.adrPosition.pl}. ${vars.terms.adrEntity.pl}. Nie ogranicza to prawa do zwrócenia się do organu ochrony konsumentów ani do sądu.

22. Operator i kontakt

Operator: ${vars.terms.operatorLegalName.pl}, ${vars.terms.operatorBusinessForm.pl}. Adres: ${vars.terms.operatorRegisteredAddress.pl}. E-mail: ${vars.terms.operatorEmail.pl}. Telefon: ${vars.terms.operatorPhone.pl}.

Obszar, w którym Patternly jest oferowane: ${vars.terms.distributionTerritories.pl}. ${vars.terms.operatorRegistrationNumber.pl}. ${vars.terms.operatorTaxIdentifier.pl}.`,
  });
}

export const termsOfService = renderTermsOfService(legalVariables);
