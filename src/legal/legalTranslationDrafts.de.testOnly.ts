/** Unapproved full German translation draft. Test fixtures only; never publish. */
export const legalTranslationDraftsDeTestOnly = Object.freeze({
  locale: "de" as const,
  testOnly: true as const,
  approvalStatus: "UNAPPROVED" as const,
  privacyPolicy: String.raw`Datenschutzerklärung von Patternly

Inkrafttreten: {{privacy.effectiveDate}}. Version {{documentVersion}}. Diese Erklärung erläutert, wie {{privacy.controllerLegalName}}, {{privacy.controllerBusinessForm}}, ansässig unter {{privacy.controllerAddress}} (der „Verantwortliche“), personenbezogene Daten in Patternly verarbeitet.

1. Verantwortlicher und Kontakt

Verantwortlicher: {{privacy.controllerLegalName}}, {{privacy.controllerBusinessForm}}, {{privacy.controllerAddress}}. Datenschutzkontakt: {{privacy.privacyEmail}}; Telefon: {{privacy.controllerPhone}}. {{privacy.dpoContact}}.

2. Geltungsbereich und Altersregelung

Diese Erklärung gilt für die mobile App, das Konto und Synchronisierungsdienste, die Website von Patternly sowie Support- und Inhaltsmeldekanäle. Lernen ohne Konto als Gast kann jüngeren Nutzern zugänglich sein. Die selbstständige Kontoeröffnung und Cloud-Synchronisierung sind Personen ab 18 Jahren vorbehalten; Patternly bietet kein Verfahren für die Zustimmung eines Erziehungsberechtigten an. Die Website von Patternly verwendet keine Analyse- oder Werbe-Cookies. Der Hosting-Anbieter verarbeitet technische Anfragedaten, etwa die IP-Adresse, um die Seiten auszuliefern und zu schützen. Auf der Seite zur Kontolöschung, sofern diese verfügbar ist, melden Sie sich an (mit E-Mail-Adresse und Passwort, mit Google oder, falls angeboten, mit Apple); die Anmeldung wird dabei nicht im Browser gespeichert, und bis zum Abschluss der Löschung wird ein technischer Eintrag im Browser gespeichert.

3. Auf Ihrem Gerät gespeicherte Daten

Bei der Nutzung als Gast oder mit Konto können eine Installationskennung, eine Kennung des lokalen Datensatzes, der ausgewählte Lernpfad, Ziele, Einstellungen, Lernsitzungen, Antworten, Ergebnisse, die Wiederholungswarteschlange, der Wiederherstellungsstatus, ein Benachrichtigungsplan und eine Warteschlange für Inhaltsmeldungen auf dem Gerät gespeichert werden. Lokale Erinnerungen werden auf dem Gerät geplant; Patternly registriert derzeit kein Server-Push-Token.

Lokale Lerndaten werden durch die von Patternly verwendeten Speichermechanismen des Geräts geschützt. Daten, die ausschließlich auf dem Gerät verbleiben, werden nicht an den Verantwortlichen gesendet, es sei denn, Sie erstellen ein Konto und synchronisieren einen zulässigen Datensatz, senden eine Meldung oder nutzen eine andere Netzwerkfunktion.

4. Konto- und Authentifizierungsdaten

Für ein Konto verarbeitet Patternly Firebase- und Patternly-Nutzerkennungen, die E-Mail-Adresse, den Verifizierungsstatus, den Authentifizierungsanbieter und Sicherheitszeitstempel, um das Konto einzurichten und zu schützen, Anfragen zu authentifizieren, unterstützte Daten zu synchronisieren, den Zugang wiederherzustellen und Missbrauch zu verhindern. Rechtsgrundlagen sind die Erfüllung des Dienstvertrags und das berechtigte Interesse des Verantwortlichen an der Dienstsicherheit; Aufbewahrungspflichten gelten, soweit Aufzeichnungen gesetzlich vorgeschrieben sind. Die Angabe einer E-Mail-Adresse ist freiwillig, ohne sie können Sie jedoch weder ein Konto erstellen noch die Synchronisierung nutzen; ohne Konto können Sie weiterhin als Gast lernen.

Google und Firebase verarbeiten Authentifizierungs- und Geräteattestierungsdaten nach ihren eigenen Bedingungen. Wenn „Mit Apple anmelden“ in einer späteren iOS-Version verfügbar wird und Sie diese Methode wählen, kann auch Apple Authentifizierungsdaten nach eigenen Bedingungen verarbeiten. Im Sinne von Artikel 14 der Datenschutz-Grundverordnung (DSGVO, Verordnung (EU) 2016/679) können diese Anbieter Quellen sein, von denen Patternly Identitäts- und Anbieterkennungen, eine zurückgemeldete E-Mail-Adresse und einen Namen sowie Geräteattestierungs- oder Sicherheitssignale erhält. Wenn Sie „Mit Apple anmelden“ wählen, fordert Patternly die Berechtigungen für E-Mail und Namen an und verwendet nur die für Authentifizierung und Kontobetrieb zurückgegebenen Felder.

5. Lern- und Synchronisierungsdaten

Wenn die Synchronisierung aktiviert ist, sendet Patternly den ausgewählten Lernpfad und abgeschlossene Lerndatensätze wie Sitzungszusammenfassungen, Ergebnisse, Antworten, Wiederholungsstatus, Versionen, Zeitstempel sowie Geräte- oder Datensatzkennungen an das Patternly-Backend. Aktive Entwürfe, Timer, Präferenzen und Benachrichtigungseinstellungen werden nicht synchronisiert. Zweck und Rechtsgrundlage sind die Bereitstellung des Kontosynchronisierungsdienstes und die Wahrung seiner Integrität.

Der Lernfortschritt wird gespeichert, solange das Konto besteht, und im Kontolöschverfahren entfernt; begrenzte Löschungsnachweise bleiben wie nachstehend beschrieben ausgenommen. Metadaten abgeschlossener Synchronisierungsvorgänge werden nach Abschluss {{privacy.completedSyncOperationRetentionDays}} Tage aufbewahrt.

6. Inhaltsmeldungen und Kommunikation

Eine Inhaltsmeldung kann eine Kategorie, eine optionale freie Beschreibung, eine zufällige Einreichungskennung, Inhalts- und Paketkennungen, Route, Spracheinstellung, App-Version, Plattform, Zeitpunkt und ein App-Check- oder Geräteattestierungstoken enthalten. Das Formular für Inhaltsmeldungen fügt weder ein Konto noch eine Kontakt-E-Mail hinzu. Eine freie Beschreibung kann dennoch personenbezogene Angaben enthalten. Der Server empfängt die Verbindungs-IP-Adresse und wandelt sie in eine Einweg-Kennung für Ratenbegrenzungen um, die ausschließlich dazu dient, wiederholte Meldungen zu begrenzen. Geben Sie keine Passwörter oder unnötigen sensiblen Informationen an.

Meldungen werden verarbeitet, um Inhalte zu verbessern und den Meldekanal zu schützen. Rechtsgrundlage ist das berechtigte Interesse des Verantwortlichen nach Artikel 6 Absatz 1 Buchstabe f DSGVO an der Richtigkeit der Inhalte und dem Schutz des Meldekanals; Sie können nach Artikel 21 DSGVO widersprechen. Alle Inhaltsmeldungen werden ab Eingang {{privacy.contentReportRetentionDays}} Tage aufbewahrt. Die Einweg-IP-Kennung wird verwendet, um zu begrenzen, wie viele Meldungen innerhalb von {{privacy.reportRateLimitIdentifierRetentionSeconds}} Sekunden (einer Stunde) gesendet werden können. Jede neu angenommene Meldung, die kein Duplikat ist, setzt den Ablaufzeitpunkt der Kennung auf {{privacy.reportRateLimitIdentifierRetentionSeconds}} Sekunden nach ihrem Eingang. Abgelaufene Datensätze werden automatisch entfernt; dies kann mit Verzögerung geschehen. Eine lokal angenommene Meldung wird entfernt, sobald der Server ihren Eingang bestätigt. Eine unbestätigte Meldung in der lokalen Warteschlange wird nach {{privacy.localReportOutboxRetentionDays}} Tagen automatisch entfernt.

7. Sicherheit und technische Daten

Patternly verwendet Authentifizierungstoken, App Check oder Geräteattestierungssignale, Anfragemetadaten, durch Hashing von Netzwerk- oder E-Mail-Daten erzeugte Ratenbegrenzungskennungen, Betriebsprotokolle und Sicherheitsereignisse, um Konten zu schützen, Fehler zu untersuchen und Missbrauch zu verhindern. Patternly verwendet weder Werbe- oder appübergreifende Tracking-SDKs noch ein allgemeines externes Produktanalyse-SDK oder ein externes SDK zur Absturzberichterstattung (SDKs sind in die App eingebundene Softwarebausteine). Wird ein Abonnement angeboten, verarbeitet RevenueCat die Kaufhistorie, um es zu verwalten, und stellt dem Verantwortlichen zusammengefasste Abonnementstatistiken zur Verfügung, wie in Abschnitt 8 beschrieben.

Betriebsprotokolle werden {{privacy.operationalLogRetentionDays}} Tage und Sicherheitsprotokolle {{privacy.securityLogRetentionDays}} Tage aufbewahrt. Patternly entfernt Zugangsdaten und Inhalte von Anfragen aus den Protokollen des Produktivbetriebs. Diese Version erstellt oder kopiert keine Kontowiederherstellungscodes mehr. Ein von einer früheren Version kopierter Code kann in der Systemzwischenablage verbleiben. Ist seine Bereinigungsmarkierung noch vorhanden, versucht Patternly nach dem gespeicherten Ablaufzeitpunkt, {{privacy.clipboardRecoveryCodeRetentionMinutes}} Minuten nach dem Kopieren, den übereinstimmenden Code zu löschen, soweit das Betriebssystem dies zulässt. Später kopierte Inhalte werden nicht entfernt; die Löschung jeder historischen Kopie ist damit nicht garantiert.

8. Auftragsverarbeiter, Empfänger und Übermittlungen

Patternly setzt folgende Dienstleister als Auftragsverarbeiter ein: {{privacy.activeCloudProcessors}}. Transaktionale E-Mails werden über {{privacy.emailDeliveryProvider}} versendet. Die Datenbank und das Backend von Patternly werden an folgendem Standort gehostet: {{privacy.hostingRegions}}. Eigenständige Verantwortliche, die Daten erhalten: {{privacy.activeIndependentRecipients}}. {{privacy.internationalTransferSafeguards}}

{{privacy.revenueCatStatus}}. Wird ein Abonnement angeboten und erwerben Sie es über Google Play, erhält Patternly über RevenueCat folgende mit Ihrem Konto verknüpfte Angaben: das gekaufte Produkt, den Status der Zugangsberechtigung, Angaben zu Verlängerung und Ablauf, Angaben zu Kündigung und Erstattungen sowie eine Transaktionskennung. Patternly zeichnet außerdem Ihre Kaufbestätigung auf (Version der Nutzungsbedingungen, Produkt, angezeigter Preis, Sprache, Zeitpunkt, Ihr Verlangen, dass der Dienst sofort beginnt, und Ihre Bestätigung, dass Ihr Widerrufsrecht mit vollständiger Erbringung der Leistung erlischt). Diese Daten werden verwendet, um Premium bereitzustellen und Beschwerden und Erstattungen zu bearbeiten (Artikel 6 Absatz 1 Buchstabe b DSGVO) und, soweit das Steuer- oder Buchführungsrecht Aufzeichnungen verlangt, um diese aufzubewahren (Artikel 6 Absatz 1 Buchstabe c DSGVO). RevenueCat stellt dem Verantwortlichen außerdem zusammengefasste Abonnementstatistiken zur Verfügung, etwa die Anzahl aktiver Abonnements; dies beruht auf dem berechtigten Interesse des Verantwortlichen, zu verstehen, wie der Dienst genutzt wird (Artikel 6 Absatz 1 Buchstabe f DSGVO), und Sie können widersprechen. Die Aufbewahrung ist in Abschnitt 14 beschrieben. Google kann Transaktions- und Abonnementaufzeichnungen unabhängig aufbewahren. Die Löschung eines Patternly-Kontos kündigt kein Google-Play-Abonnement und entfernt keine Daten, für die Google eigenständig verantwortlich ist. Patternly überprüft seine Auftragsverarbeiter, Empfänger und Übermittlungsvereinbarungen, wenn sich Anbieter oder deren Verarbeitungsorte ändern.

9. Aufbewahrung und Kontolöschung

Konto- und synchronisierte Lerndaten werden gespeichert, solange das Konto aktiv ist, sofern keine kürzere Frist oder ein früheres gültiges Ersuchen gilt. Bei der Kontolöschung werden die Daten des Kontos, die Identitätszuordnungen und das Authentifizierungskonto entfernt. Mit einem Konto verknüpfte, ältere Inhaltsmeldungen werden davon getrennt. Wenn Sie später ein Abonnement über einen App-Store beziehen, kündigt die Kontolöschung dieses Abonnement nicht selbst.

Nach der Löschung bewahrt Patternly ein mit einem Schlüssel erzeugtes Einweg-Pseudonym (eine unkenntlich gemachte Markierung, die sich ohne einen geheimen Schlüssel nicht in Ihre Kennung zurückverwandeln lässt) ausschließlich dazu auf, eine versehentliche Wiederherstellung des gelöschten Kontos zu verhindern, und zwar für {{privacy.deletionTombstoneRetentionDays}} Tage ab dem ursprünglichen Löschzeitpunkt, ohne Verlängerung dieses Zeitraums. Es bleibt ein personenbezogenes Datum und ist nicht anonym; die ursprüngliche Kennung des Anmeldeanbieters wird jedoch nicht aufbewahrt. Rechtsgrundlage ist das berechtigte Interesse des Verantwortlichen nach Artikel 6 Absatz 1 Buchstabe f DSGVO. Sie können dieser Verarbeitung nach Artikel 21 DSGVO widersprechen, indem Sie {{privacy.privacyEmail}} kontaktieren. Ein minimaler Nachweis des abgeschlossenen Löschvorgangs, der eine nicht sprechende Vorgangskennung und Bestätigungsnummer, Datum und Ergebnis enthält, kann für {{privacy.deletionEvidenceRetentionMonths}} Kalendermonate nach Abschluss aufbewahrt werden, um den Vorgang anhand der vom Nutzer vorgelegten Bestätigungsnummer zu überprüfen. Er enthält keine Lerndaten. Rechtsgrundlage ist das berechtigte Interesse des Verantwortlichen nach Artikel 6 Absatz 1 Buchstabe f DSGVO, im Einklang mit dem Grundsatz der Rechenschaftspflicht nach Artikel 5 Absatz 2 DSGVO nachweisen zu können, dass die Löschung durchgeführt wurde; auch dieser Verarbeitung können Sie widersprechen. Patternly führt nach der Löschung keine allgemeine Datei zur Betrugsabwehr. {{privacy.backupPurgeDisclosure}}

10. Ihre Rechte

Vorbehaltlich des anwendbaren Rechts können Sie Auskunft und die nach Artikel 15 DSGVO erforderlichen Informationen, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit verlangen oder der Verarbeitung auf Grundlage berechtigter Interessen widersprechen (siehe unten). Patternly stützt sich nur bei den in Abschnitt 13 beschriebenen Nutzungssummen der App auf die Einwilligung; Sie können sie jederzeit widerrufen, ohne die Rechtmäßigkeit der vorherigen Verarbeitung zu berühren. Kontaktieren Sie {{privacy.privacyEmail}}. Anfragen sind normalerweise kostenlos. Patternly darf Ihre Identität überprüfen und muss innerhalb eines Monats antworten; soweit gesetzlich zulässig, kann diese Frist nach einer Mitteilung innerhalb des ersten Monats mit Begründung um bis zu zwei weitere Monate verlängert werden. Jede Ablehnung muss begründet sein und auf Beschwerde- und Klagemöglichkeiten hinweisen.

Widerspruchsrecht. Sie können aus Gründen, die sich aus Ihrer besonderen Situation ergeben, jederzeit Widerspruch gegen die in Abschnitt 13 aufgeführten Verarbeitungen einlegen, die auf berechtigten Interessen des Verantwortlichen beruhen (Artikel 6 Absatz 1 Buchstabe f DSGVO), insbesondere: Sicherheit von Konto und Dienst sowie Verhinderung von Missbrauch, Inhaltsmeldungen, die Löschmarkierung des Kontos, den Nachweis der abgeschlossenen Löschung, die Aufzeichnung der von Ihnen angenommenen Version der Nutzungsbedingungen, zur Verfolgung von Rechtsansprüchen aufbewahrte Nachweise und, falls ein Abonnement angeboten wird, zusammengefasste Abonnementstatistiken. Schreiben Sie an {{privacy.privacyEmail}}. Patternly stellt die Verarbeitung dann ein, es sei denn, es werden zwingende schutzwürdige Gründe für die Verarbeitung nachgewiesen, die Ihre Interessen, Rechte und Freiheiten überwiegen, oder die Verarbeitung dient der Geltendmachung, Ausübung oder Verteidigung von Rechtsansprüchen.

Patternly kann zusätzliche Angaben verlangen, wenn Sie ohne diese nicht identifiziert werden können, etwa wenn Sie als Gast lernen. Sie können sich bei {{privacy.supervisoryAuthority}} oder einer anderen zuständigen Behörde beschweren und gerichtlichen Rechtsschutz suchen. Patternly trifft keine ausschließlich automatisierten Entscheidungen mit rechtlicher oder ähnlich erheblicher Wirkung.

11. Änderungen und Versionsnachweis

Jede veröffentlichte Erklärung hat ein Wirksamkeitsdatum und eine unveränderliche Version. Wesentliche Änderungen werden mitgeteilt, soweit das Gesetz dies verlangt. Ist eine Einwilligung Rechtsgrundlage, wird erforderlichenfalls eine neue Einwilligung eingeholt. Solange das Konto besteht, speichert Patternly Sprache, Version, Zeitpunkt und Umfang dessen, was der Kontonutzer angenommen oder zur Kenntnis genommen hat (Abschnitt 14).

12. Angaben zum Verantwortlichen

{{privacy.registrationNumber}}. {{privacy.taxIdentifier}}. Gebiet, in dem Patternly angeboten wird: {{privacy.distributionTerritories}}.

13. Verarbeitungszwecke und Rechtsgrundlagen

{{privacy.processingRegisterDisclosure}}

14. Detaillierte Aufbewahrungsfristen

{{privacy.retentionRegisterDisclosure}}`,
  termsOfService: String.raw`Nutzungsbedingungen von Patternly

Inkrafttreten: {{terms.effectiveDate}}. Version {{documentVersion}}. Diese Bedingungen sind der Vertrag zwischen Ihnen und dem Betreiber von Patternly (dem „Betreiber“) über Ihre Nutzung von Patternly. Betreiber ist {{terms.operatorLegalName}}, {{terms.operatorBusinessForm}}, {{terms.operatorRegisteredAddress}}.

1. Annahme dieser Bedingungen

Wenn Sie ein Konto erstellen oder kontobasierte Patternly-Dienste anderweitig nutzen, stimmen Sie diesen Bedingungen zu und nehmen die gesonderte Datenschutzerklärung zur Kenntnis. Wenn Sie nicht zustimmen, erstellen Sie kein Konto. Eine Gastnutzung, für die keine Zustimmung erforderlich ist, unterliegt weiterhin dem anwendbaren Recht und den Regeln, die für einen sicheren Betrieb der App erforderlich sind.

2. Teilnahmevoraussetzungen

Sie müssen mindestens {{terms.minimumUserAge}} Jahre alt sein, um ein Konto zu erstellen. Patternly bietet kein Zustimmungsverfahren für Eltern oder Erziehungsberechtigte an; jüngere Nutzer können daher kein Konto erstellen. Die Altersregel gilt für {{terms.minimumUserAgeScope}}. Sie müssen richtige Kontoinformationen angeben und Ihre Zugangsdaten schützen.

3. Der Dienst

Patternly ist ein unabhängiges Lernwerkzeug zur Übung für technische Vorstellungsgespräche und zertifizierungsbezogene Themen. Patternly ist weder ein offizieller Zertifizierungsanbieter noch eine Prüfungsbehörde, Personalvermittlung oder Schule und garantiert weder eine Beschäftigung noch Prüfungsergebnisse oder berufliche Kompetenz.

Funktionen und Inhalte können sich mit der Weiterentwicklung des Dienstes ändern. Wesentliche Änderungen, die einen aktiven kostenpflichtigen Dienst oder Ihre Rechte betreffen, werden nach Maßgabe des anwendbaren Rechts mitgeteilt.

4. Gastnutzung und Konten

Einige Funktionen können als Gast genutzt werden und speichern Daten auf dem Gerät. Ein Konto kann die Wiederherstellung und Synchronisierung unterstützter Daten ermöglichen. Sie sind für Aktivitäten in Ihrem Konto verantwortlich, die darauf zurückgehen, dass Sie selbst Ihre Zugangsdaten nicht geschützt haben. Für Aktivitäten Dritter, die Sie bei angemessener Sorgfalt nicht hätten verhindern können, sind Sie nicht verantwortlich. Melden Sie einen unbefugten Zugriff unverzüglich.

Der Vertrag über den Kontodienst wird auf unbestimmte Zeit geschlossen und läuft, bis Sie oder der Betreiber ihn gemäß diesen Bedingungen beenden. Die Löschung Ihres Patternly-Kontos beendet den Vertrag über das Konto. Wenn Sie später ein Abonnement über Google Play erwerben, kündigt die Kontolöschung dieses Abonnement nicht selbst.

Sie können Ihr Konto über den verfügbaren Löschvorgang in der App löschen. Die Datenschutzerklärung erläutert die betroffenen Daten, Aufbewahrungsregeln und Grenzen der Löschung.

5. Lizenz für App und Inhalte

Der Betreiber räumt Ihnen für die Dauer des Vertrags vorbehaltlich dieser Bedingungen und des anwendbaren Rechts ein persönliches, nicht ausschließliches und nicht übertragbares Recht ein, den Dienst und seine Inhalte zu Ihren eigenen Lernzwecken zu nutzen. Patternly und seine Originalinhalte bleiben durch Rechte des geistigen Eigentums geschützt.

Für eine über Apple bezogene App gilt für die App-Lizenz zusätzlich der Standard-Lizenzvertrag von Apple für Endnutzer lizenzierter Anwendungen (Apple Standard Licensed Application End User License Agreement), sofern der Betreiber im App Store keinen eigenen Lizenzvertrag für die App bereitstellt. Diese Bedingungen regeln den Patternly-Dienst und ersetzen keine zwingenden Apple-Bedingungen.

6. Zulässige Nutzung

Missbrauchen Sie den Dienst nicht, beeinträchtigen Sie weder seine Sicherheit noch seinen Betrieb, greifen Sie nicht auf das Konto einer anderen Person zu, automatisieren Sie den Zugang nicht außerhalb unterstützter Funktionen, umgehen Sie keine Zugangskontrollen, entnehmen oder verbreiten Sie keine wesentlichen Teile der Inhalte und nutzen Sie Patternly nicht unter Verstoß gegen Gesetze oder Rechte Dritter.

Sie dürfen im gesetzlich zulässigen Umfang begrenzte Auszüge zitieren; ohne schriftliche Genehmigung dürfen Sie jedoch weder die Fragensammlung erneut veröffentlichen noch den Zugang zu Patternly-Inhalten verkaufen.


7. Premium und Abonnements

Neue Premium-Käufe sind derzeit deaktiviert; es gibt daher kein aktuelles kostenpflichtiges Angebot. Falls Käufe später aktiviert werden, ist folgendes Angebot beabsichtigt: {{terms.premiumProductName}} (Produktkennung {{terms.premiumProductIdentifier}}), ein monatlicher, sich automatisch verlängernder digitaler Dienst ohne Probezeitraum. Der für Polen geplante Preis einschließlich anwendbarer Steuern beträgt {{terms.premiumPriceIncludingTaxes}} (Abrechnungszeitraum: {{terms.premiumBillingPeriod}}), und für jede Verlängerung sind {{terms.premiumRenewalPriceIncludingTaxes}} geplant (Abrechnungszeitraum: {{terms.premiumBillingPeriod}}). Diese Preise sind Planungen und kein aktuelles Angebot; Preise für andere Länder sind nicht bestätigt. Bevor Sie kaufen können, werden auf der Kaufseite der Verkäufer, der aktuelle Preis für Ihr Land, der Verlängerungszeitraum, der Umfang von Premium, die Art und der Zeitpunkt der Zahlung, der Beginn des Dienstes sowie der Hinweis angezeigt, dass Sie mit der Bestellung eine Zahlungspflicht eingehen. {{terms.premiumServiceScope}}

{{terms.merchantOfRecord}}. Falls ein Abonnement später verfügbar gemacht und über Google Play erworben wird, stellt Google den Zahlungs- und Abonnementverwaltungskanal dieses Stores bereit; dadurch entfallen weder die Verantwortung des Betreibers für die Vertragsmäßigkeit von Patternly noch Ihre gesetzlichen Ansprüche gegen den verantwortlichen Händler.

Ein Abonnement verlängert sich nur zu den vor dem Kauf klar angezeigten Bedingungen. Falls Sie später eines über Google Play erwerben, können Sie künftige Verlängerungen in den Einstellungen Ihrer Google-Play-Abonnements stoppen; die Löschung der App oder Ihres Patternly-Kontos kündigt dieses Google-Play-Abonnement nicht. Einer erheblichen Preiserhöhung stimmen Sie niemals allein dadurch zu, dass Sie Patternly weiter nutzen; sie erfordert den gesetzlich vorgesehenen Mechanismus der ausdrücklichen Zustimmung, des erneuten Kaufs oder der Verlängerung.

Falls Sie später ein Abonnement über Google Play erwerben, kann Google Transaktionserstattungen über seine Plattform bearbeiten. Beschwerden über den Patternly-Dienst, seine Vertragsmäßigkeit oder gesetzliche Verbraucherrechte können Sie weiterhin an den Betreiber richten.

Der Premium-Zugang beginnt nur dann unmittelbar nach dem Kauf, wenn Sie in einem gesonderten Schritt ausdrücklich verlangen, dass der Dienst vor Ablauf der 14-tägigen Widerrufsfrist beginnt; diese Auswahl ist niemals vorausgewählt. Widerrufen Sie nach Beginn des Dienstes, müssen Sie möglicherweise einen anteiligen Betrag für die bis zum Widerruf erbrachte Leistung zahlen, soweit zwingendes Recht dies erlaubt. Im selben Schritt bestätigen Sie auch, dass Sie wissen, dass Ihr Widerrufsrecht mit vollständiger Erbringung der Leistung erlischt. Der bloße Beginn des Dienstes lässt dieses Recht nicht erlöschen. Im Übrigen bleibt Ihr gesetzliches Widerrufsrecht unberührt. Eine Beschwerde können Sie jederzeit einreichen; die Frist von 14 Tagen begrenzt Beschwerden nicht.


8. Verfügbarkeit und Änderungen

Der Betreiber bemüht sich, Patternly verfügbar zu halten, garantiert jedoch keinen ununterbrochenen oder fehlerfreien Zugang. Wartungsarbeiten, Sicherheitsvorfälle, Ausfälle von Anbietern, Gerätebeschränkungen oder gesetzliche Anforderungen können Funktionen unterbrechen. Offline verfügbare und synchronisierte Daten sind möglicherweise nicht immer im gleichen Umfang verfügbar.

Wird eine kostenpflichtige Funktion wesentlich eingestellt, gewährt der Betreiber alle nach dem anwendbaren Verbraucherrecht und den Regeln der Kaufplattform erforderlichen Abhilfen.

9. Meldungen und Kommunikation

Wenn Sie eine Inhaltsmeldung oder Supportnachricht einreichen, bestätigen Sie, dass sie rechtmäßig ist und wissentlich kein Material enthält, zu dessen Weitergabe Sie nicht berechtigt sind. Sie behalten Ihre Rechte an der Nachricht und gestatten dem Betreiber ihre Nutzung nur, soweit dies zur Prüfung der Meldung, zu Ihrer Unterstützung, zum Schutz des Dienstes und zur Erfüllung gesetzlicher Pflichten erforderlich ist. Die Datenschutzerklärung erläutert die damit verbundene Datenverarbeitung.

10. Sperrung und Beendigung

Sie können die Nutzung von Patternly jederzeit beenden und Ihr Konto löschen. Falls später ein Plattformabonnement verfügbar wird, müssen Sie es möglicherweise gesondert über diese Plattform kündigen. Der Betreiber darf den Zugang nur wegen eines wesentlichen Verstoßes, einer bestätigten Sicherheitsbedrohung, einer rechtswidrigen Nutzung, einer Nichtzahlung oder einer verbindlichen gesetzlichen Anforderung verhältnismäßig beschränken. Den Vertrag über das Konto darf der Betreiber nur wegen eines wesentlichen Verstoßes, den Sie trotz Hinweises nicht behoben haben, wegen einer rechtswidrigen Nutzung oder wegen der Einstellung des Dienstes Patternly kündigen. Der Betreiber teilt Ihnen dies mindestens 30 Tage im Voraus auf einem dauerhaften Datenträger mit, sofern das Gesetz kein früheres Handeln verlangt, und erstattet Beträge, die für die Zeit nach der Beendigung gezahlt wurden.

Außer wenn sofortiges Handeln zur Schadensverhütung oder zur Einhaltung des Gesetzes erforderlich ist, erläutert der Betreiber den Grund, kündigt die Maßnahme mit angemessener Frist an und gibt Ihnen Gelegenheit, den Verstoß zu beheben. Sie können über {{terms.complaintEmail}} Einspruch einlegen. Der Zugang wird wiederhergestellt, sobald der Grund entfällt. Eine Sperrung beseitigt weder gesetzliche Rechte auf Vertragsmäßigkeit, Erstattung, Datenrückgabe, Beschwerde oder Kündigung. Falls Sie später ein Abonnement über Google Play erwerben, beendet eine Sperrung dessen künftige Verlängerungen nicht selbst.

11. Verantwortung und gesetzliche Rechte

Patternly bietet Lernunterstützung, aber keine berufliche, beschäftigungsbezogene, prüfungsbezogene, rechtliche, finanzielle oder sonstige regulierte Beratung. Sie bleiben für Entscheidungen auf Grundlage des Dienstes und für die Prüfung von Anforderungen bei der jeweils zuständigen offiziellen Stelle verantwortlich.

Der Betreiber schließt eine nach zwingendem Recht bestehende Haftung nicht aus und begrenzt sie nicht. Nichts in diesen Bedingungen beschränkt Rechte hinsichtlich der Vertragsmäßigkeit digitaler Dienste, erforderlicher Aktualisierungen, Preisminderung, Widerruf, Beendigung, Erstattung, Beschwerdebearbeitung, Personenschäden, Vorsatz, grober Fahrlässigkeit oder sonstiger Haftung, die gesetzlich nicht beschränkt werden darf.

12. Dienste Dritter

Patternly kann auf Google sowie Anbieter für Authentifizierung, Hosting, Benachrichtigungen und Abrechnung zurückgreifen. Für Ihre Beziehung zu diesen Anbietern können deren eigene Bedingungen gelten. Hinweise auf Zertifizierungsanbieter und Technologieinhaber bezeichnen Lernthemen und bedeuten keine Förderung oder Empfehlung.

13. Anwendbares Recht und Streitigkeiten

Für diese Bedingungen gilt {{terms.governingLaw}}. Wenn Sie Verbraucher mit gewöhnlichem Aufenthalt in einem anderen Land des Europäischen Wirtschaftsraums sind, wird Ihnen durch diese Rechtswahl nicht der Schutz entzogen, den Ihnen die zwingenden Vorschriften des Rechts dieses Landes gewähren. Die Zuständigkeit bestimmt sich nach {{terms.competentCourts}}, ohne Ihnen zwingenden Verbraucherschutz oder das Recht zu nehmen, eine Klage bei einem nach dem anwendbaren Recht an Ihrem Wohnort verfügbaren Gericht einzureichen.

Vor Erhebung einer förmlichen Klage können Sie den Betreiber kontaktieren, damit die Angelegenheit geprüft werden kann. Dadurch werden gesetzliche Beschwerde-, Aufsichts-, alternative Streitbeilegungs- oder Gerichtsrechte nicht eingeschränkt.

14. Änderungen des Dienstes, des Preises und der Bedingungen

Der Betreiber darf den digitalen Dienst ohne Mehrkosten nur aus einem hier genannten berechtigten Grund ändern: Einhaltung des Rechts, Sicherheit, Interoperabilität, Fehlerbehebung oder Verbesserung von Funktionen ohne Verringerung des vertraglich vereinbarten Umfangs des kostenpflichtigen Dienstes. Eine nachteilige Änderung wird mindestens 30 Tage im Voraus auf einem dauerhaften Datenträger erläutert, es sei denn, das Gesetz oder eine dringende Sicherheitsbedrohung verlangt zwingend eine sofortige Änderung.

Beeinträchtigt eine solche Änderung Ihren Zugang zum Dienst oder dessen Nutzung mehr als nur unerheblich, können Sie den Vertrag binnen 30 Tagen nach Erhalt der Mitteilung oder nach der Änderung, je nachdem, welcher Zeitpunkt später liegt, unentgeltlich beenden, es sei denn, der Betreiber ermöglicht es Ihnen, die unveränderte, vertragsgemäße Version ohne Mehrkosten zu behalten. Wesentliche Preisänderungen erfordern den anwendbaren Mechanismus der ausdrücklichen Zustimmung, des erneuten Kaufs oder der Verlängerung; die weitere Nutzung stellt keine stillschweigende Zustimmung dar.

Der Betreiber darf diese Bedingungen nur aus einem der folgenden Gründe ändern: eine Änderung der Rechtslage oder eine verbindliche Entscheidung einer Behörde oder eines Gerichts, die den Dienst betrifft; eine Änderung der Funktionsweise des Dienstes oder seines Funktionsangebots; ein Wechsel von Anbietern oder Vertriebskanälen; Sicherheit oder Verhinderung von Missbrauch; oder die Berichtigung von Fehlern und unklaren Formulierungen. Der Betreiber informiert Sie mindestens 14 Tage vor Inkrafttreten der neuen Version per E-Mail oder in der App auf einem dauerhaften Datenträger und fügt eine Zusammenfassung der Änderungen bei. Wenn Sie die neue Version nicht annehmen, können Sie den Vertrag vor ihrem Inkrafttreten beenden, indem Sie Ihr Konto löschen und, falls Sie ein Abonnement haben, dessen Verlängerung kündigen. Die von Ihnen angenommene Version bleibt für Sie auf einem dauerhaften Datenträger verfügbar.

15. Vertragsschluss und dauerhafter Nachweis

Bevor Sie ein Konto erstellen oder etwas kaufen, stehen Ihnen diese Bedingungen und die erforderlichen vorvertraglichen Informationen kostenlos in einer speicherbaren Form zur Verfügung. Der Vertrag kommt zustande, wenn Sie durch eine eindeutige Handlung die bezeichnete Version annehmen. Jede Schaltfläche für eine kostenpflichtige Bestellung weist darauf hin, dass die Bestellung eine Zahlungspflicht begründet.

Der Betreiber bestätigt einen Kauf auf einem dauerhaften Datenträger und speichert Version der Bedingungen, Angebot, Preis, Verlängerungsbedingungen, Zeitpunkt, Sprache und Einwilligungen, die zu der Transaktion gehören.

16. Technische Anforderungen

{{terms.technicalRequirements}}. Internetzugang ist für Kontoauthentifizierung, Synchronisierung und Kommunikation mit dem Betreiber erforderlich. Wenn Store-Käufe aktiviert werden, ist Internetzugang auch für deren Kauf oder Wiederherstellung erforderlich. Unterstützte Offline-Funktionen können auf bereits auf dem Gerät verfügbare Daten beschränkt sein.

{{terms.supportCommitment}}. Erforderliche Sicherheits- und Konformitätsaktualisierungen werden für den vertraglich und nach zwingendem Recht vorgeschriebenen Zeitraum bereitgestellt.

17. Widerruf durch Verbraucher

Wenn Sie ein berechtigter Verbraucher sind, können Sie einen Fernabsatzvertrag grundsätzlich binnen 14 Tagen ohne Angabe von Gründen widerrufen. Senden Sie vor Ablauf der Frist eine eindeutige Erklärung an {{terms.withdrawalEmail}} oder die Postanschrift des Betreibers. Sie können erklären: „Hiermit widerrufe ich den Vertrag über [Dienst], bestellt am [Datum], Name, Anschrift, Datum und Unterschrift bei Übermittlung auf Papier.“ Dieses Muster ist freiwillig.

18. Vertragsmäßigkeit des digitalen Dienstes

Patternly muss seiner Beschreibung, dem vereinbarten Umfang des kostenpflichtigen Dienstes, der Funktionalität, Kompatibilität, Barrierefreiheit, Kontinuität, Sicherheit und den Aktualisierungen entsprechen, die Sie nach Vertrag und zwingendem Recht vernünftigerweise erwarten dürfen. Melden Sie eine Abweichung an {{terms.complaintEmail}}. Sie können verlangen, dass die Vertragsmäßigkeit innerhalb angemessener Frist und ohne erhebliche Unannehmlichkeiten hergestellt wird.

Wenn die gesetzlichen Voraussetzungen erfüllt sind, können Sie vom verantwortlichen Händler eine verhältnismäßige Preisminderung verlangen oder den Vertrag beenden und die entsprechende Erstattung erhalten. Falls Sie über Google Play gekauft haben, ersetzen dessen Transaktionswerkzeuge diese Rechtsbehelfe nicht.

19. Beschwerden

Richten Sie eine Beschwerde an {{terms.complaintEmail}} oder die Postanschrift des Betreibers. Geben Sie möglichst das Konto oder die Transaktion an, beschreiben Sie das Problem und die gewünschte Abhilfe und senden Sie keine Passwörter. Der Betreiber bestätigt den Eingang auf einem dauerhaften Datenträger und antwortet binnen 14 Tagen nach Eingang, sofern keine kürzere zwingende Frist gilt. Die Antwortfrist von 14 Tagen ist keine Frist zur Einreichung einer Beschwerde.

20. Daten nach Vertragsende

Soweit Ihnen das anwendbare Recht einen Anspruch auf Abruf nicht personenbezogener Inhalte gibt, die Sie bereitgestellt oder erstellt haben, können Sie diese über {{terms.complaintEmail}} anfordern. Der Betreiber stellt die entsprechenden Inhalte vorbehaltlich gesetzlicher Ausnahmen kostenlos, ohne Behinderung, innerhalb angemessener Zeit und in einem allgemein verwendeten maschinenlesbaren Format bereit.

21. Außergerichtliche Streitbeilegung

Dieser Abschnitt betrifft die außergerichtliche Beilegung von Verbraucherstreitigkeiten (alternative Streitbeilegung, englisch „alternative dispute resolution“, ADR). {{terms.adrPosition}}. {{terms.adrEntity}}. Ihr Recht, sich an eine Verbraucherbehörde oder ein Gericht zu wenden, wird dadurch nicht eingeschränkt.

22. Betreiber und Kontakt

Betreiber: {{terms.operatorLegalName}}, {{terms.operatorBusinessForm}}. Anschrift: {{terms.operatorRegisteredAddress}}. E-Mail: {{terms.operatorEmail}}. Telefon: {{terms.operatorPhone}}.

Gebiet, in dem Patternly angeboten wird: {{terms.distributionTerritories}}. {{terms.operatorRegistrationNumber}}. {{terms.operatorTaxIdentifier}}.`,
});
