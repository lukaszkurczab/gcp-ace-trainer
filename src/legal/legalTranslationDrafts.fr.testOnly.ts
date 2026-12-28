/** Projet de traduction française intégrale, non approuvé. Réservé aux tests. */
export const legalTranslationDraftsFrTestOnly = Object.freeze({
  locale: "fr" as const,
  testOnly: true as const,
  approvalStatus: "UNAPPROVED" as const,
  privacyPolicy: String.raw`Politique de confidentialité de Patternly

Entrée en vigueur : {{privacy.effectiveDate}}. Version {{documentVersion}}. La présente Politique explique comment {{privacy.controllerLegalName}}, {{privacy.controllerBusinessForm}}, établi à {{privacy.controllerAddress}} (le « Responsable du traitement »), traite les données personnelles dans Patternly.

1. Responsable du traitement et contact

Responsable du traitement : {{privacy.controllerLegalName}}, {{privacy.controllerBusinessForm}}, {{privacy.controllerAddress}}. Contact relatif à la confidentialité : {{privacy.privacyEmail}} ; téléphone : {{privacy.controllerPhone}}. {{privacy.dpoContact}}.

2. Champ d’application et âge

La présente Politique couvre l’application mobile, le compte et les services de synchronisation, le site web de Patternly ainsi que les canaux d’assistance et de signalement de contenu. L’apprentissage sans compte en mode invité peut être proposé aux utilisateurs plus jeunes. La création autonome d’un compte et la synchronisation dans le cloud sont réservées aux personnes âgées d’au moins 18 ans ; Patternly ne propose aucune procédure de consentement parental ou du tuteur. Le site web de Patternly n’utilise pas de cookies de mesure d’audience ni de publicité. L’hébergeur traite les données techniques des requêtes, telles que l’adresse IP, afin de fournir et de sécuriser les pages. La page de suppression du compte, lorsqu’elle est disponible, vous connecte (avec votre adresse e-mail et votre mot de passe, avec Google ou, si cette option est proposée, avec Apple) sans mémoriser la connexion dans le navigateur, et enregistre dans le navigateur une seule entrée technique jusqu’à la fin de la suppression.

3. Données conservées sur votre appareil

L’utilisation en mode invité ou avec un compte peut enregistrer sur l’appareil un identifiant d’installation, un identifiant de jeu de données local, le parcours choisi, les objectifs, les paramètres, les sessions d’apprentissage, les réponses, les résultats, la file de révision, l’état de récupération, le calendrier des notifications et la file d’attente des signalements de contenu. Les rappels locaux sont programmés sur l’appareil ; Patternly n’enregistre actuellement aucun jeton de notification push sur un serveur.

Les données d’apprentissage locales sont protégées par les contrôles de stockage de l’appareil utilisés par Patternly. Les données qui restent uniquement sur l’appareil ne sont pas envoyées au Responsable du traitement, sauf si vous créez un compte et synchronisez un enregistrement autorisé, soumettez un signalement ou utilisez une autre fonctionnalité réseau.

4. Données de compte et d’authentification

Pour un compte, Patternly traite les identifiants d’utilisateur Firebase et Patternly, l’adresse e-mail, l’état de vérification, le fournisseur d’authentification et les horodatages de sécurité afin de créer et sécuriser le compte, authentifier les requêtes, synchroniser les données prises en charge, rétablir l’accès et prévenir les abus. Les bases juridiques sont l’exécution du contrat de service et l’intérêt légitime du Responsable du traitement à assurer la sécurité du service ; les obligations légales s’appliquent aux dossiers dont la conservation est requise. La communication d’une adresse e-mail est facultative, mais sans elle vous ne pouvez ni créer un compte ni utiliser la synchronisation ; sans compte, vous pouvez toujours apprendre en mode invité.

Google et Firebase traitent les données d’authentification et d’attestation de l’appareil selon leurs propres conditions. Si « Se connecter avec Apple » est proposé dans une version ultérieure d’iOS et que vous choisissez cette méthode, Apple peut également traiter des données d’authentification selon ses propres conditions. Au sens de l’article 14 du RGPD, ces prestataires peuvent être des sources auprès desquelles Patternly reçoit des identifiants d’identité et de prestataire, une adresse e-mail et un nom lorsqu’ils sont renvoyés, ainsi que des signaux d’attestation de l’appareil ou de sécurité. Si vous choisissez « Se connecter avec Apple », Patternly demande les autorisations relatives à l’e-mail et au nom et limite leur utilisation aux champs renvoyés pour l’authentification et le fonctionnement du compte.

5. Données d’apprentissage et de synchronisation

Lorsque la synchronisation est activée, Patternly envoie aux serveurs de Patternly le parcours sélectionné et les enregistrements d’apprentissage achevés, tels que les résumés de session, résultats, réponses, état des révisions, versions, horodatages et identifiants de l’appareil ou du jeu de données. Les sessions inachevées, les chronomètres, les préférences et les paramètres de notification ne sont pas synchronisés. La finalité et la base juridique sont la fourniture du service de synchronisation du compte et le maintien de son intégrité.

La progression d’apprentissage est conservée tant que le compte existe et est supprimée selon la procédure de suppression du compte, sous réserve des preuves limitées de suppression décrites ci-dessous. Les métadonnées des opérations de synchronisation achevées sont conservées pendant {{privacy.completedSyncOperationRetentionDays}} jours après leur achèvement.

6. Signalements de contenu et communications

Un signalement de contenu peut comprendre une catégorie, une description libre facultative, un identifiant de soumission aléatoire, des identifiants de contenu et de paquet, l’écran concerné, la langue, la version de l’application, la plateforme, la date et un jeton App Check ou d’attestation de l’appareil. Le formulaire de signalement de contenu n’ajoute ni compte ni adresse e-mail de contact. Une description libre peut néanmoins contenir des informations personnelles. Le serveur reçoit l’adresse IP de connexion et la transforme en identifiant de limitation du débit utilisé uniquement pour limiter les signalements répétés. Ne communiquez pas de mots de passe ni d’informations sensibles inutiles.

Les signalements sont traités afin d’améliorer le contenu et de protéger le canal de signalement. La base juridique est l’intérêt légitime du Responsable du traitement au sens de l’article 6, paragraphe 1, point f), du RGPD, qui consiste à maintenir l’exactitude du contenu et à protéger le canal de signalement ; vous pouvez vous y opposer conformément à l’article 21 du RGPD. Tous les signalements de contenu sont conservés pendant {{privacy.contentReportRetentionDays}} jours à compter de leur réception. L’identifiant IP à sens unique sert à limiter le nombre de signalements qui peuvent être envoyés en {{privacy.reportRateLimitIdentifierRetentionSeconds}} secondes (une heure). Chaque nouveau signalement accepté qui n’est pas un doublon fixe l’expiration de l’identifiant à {{privacy.reportRateLimitIdentifierRetentionSeconds}} secondes après sa réception. Les enregistrements expirés sont supprimés automatiquement, parfois avec un certain délai. Un signalement accepté localement est supprimé de l’appareil lorsque le serveur en confirme la réception. Un signalement non confirmé dans la file locale est automatiquement supprimé au bout de {{privacy.localReportOutboxRetentionDays}} jours.

7. Sécurité et données techniques

Patternly utilise des jetons d’authentification, App Check ou des signaux d’attestation de l’appareil, des métadonnées de requête, des identifiants de limitation du débit dérivés par hachage des données réseau ou d’adresse e-mail, des journaux opérationnels et des événements de sécurité pour protéger les comptes, enquêter sur les incidents et prévenir les abus. Patternly n’utilise ni kit de développement (SDK) publicitaire ou de suivi entre applications, ni SDK externe général d’analyse de l’utilisation du produit, ni SDK externe de rapport de plantage. Si un abonnement est proposé, RevenueCat traite l’historique des achats afin de le gérer et fournit au Responsable du traitement des statistiques agrégées sur les abonnements, comme indiqué à la section 8.

Les journaux opérationnels sont conservés pendant {{privacy.operationalLogRetentionDays}} jours et les journaux de sécurité pendant {{privacy.securityLogRetentionDays}} jours. Patternly supprime les identifiants d’accès et le contenu des requêtes dans les journaux de production. Cette version ne crée ni ne copie plus de codes de récupération de compte. Un code copié par une version antérieure peut rester dans le presse-papiers système. Si son marqueur de nettoyage est encore présent, Patternly tente d’effacer le code correspondant à l’échéance enregistrée, {{privacy.clipboardRecoveryCodeRetentionMinutes}} minutes après sa copie, lorsque le système d’exploitation le permet. Les contenus copiés ensuite ne sont pas supprimés ; cela ne garantit pas l’effacement de toutes les copies historiques.

8. Sous-traitants, destinataires et transferts

Patternly fait appel aux prestataires de services suivants en qualité de sous-traitants : {{privacy.activeCloudProcessors}}. Les e-mails transactionnels sont envoyés par l’intermédiaire de {{privacy.emailDeliveryProvider}}. La base de données et les serveurs de Patternly sont hébergés dans la région {{privacy.hostingRegions}}. Responsables du traitement distincts qui reçoivent des données : {{privacy.activeIndependentRecipients}}. {{privacy.internationalTransferSafeguards}}

{{privacy.revenueCatStatus}}. Si un abonnement est proposé et que vous l’achetez par l’intermédiaire de Google Play, Patternly reçoit par RevenueCat, en lien avec votre compte : le produit acheté, l’état du droit d’accès, les informations relatives au renouvellement et à l’expiration, les informations relatives à la résiliation et aux remboursements, ainsi qu’un identifiant de transaction. Patternly enregistre également votre confirmation d’achat (version des Conditions, produit, prix affiché, langue, date et heure, votre demande que le service commence immédiatement et votre reconnaissance du fait que vous perdrez votre droit de rétractation une fois le service entièrement exécuté). Ces données servent à fournir Premium et à traiter les réclamations et les remboursements (article 6, paragraphe 1, point b), du RGPD) et, lorsque la législation fiscale ou comptable impose la tenue de justificatifs, à les conserver (article 6, paragraphe 1, point c), du RGPD). RevenueCat fournit aussi au Responsable du traitement des statistiques agrégées sur les abonnements, telles que le nombre d’abonnements actifs ; ce traitement repose sur l’intérêt légitime du Responsable du traitement à comprendre comment le service est utilisé (article 6, paragraphe 1, point f), du RGPD), et vous pouvez vous y opposer. La conservation est décrite à la section 14. Google peut conserver de manière indépendante des données de transaction et d’abonnement. La suppression d’un compte Patternly ne résilie pas un abonnement Google Play et ne supprime pas les données dont Google est responsable de manière indépendante. Patternly réexamine ses sous-traitants, destinataires et dispositifs de transfert lorsque les prestataires ou leurs lieux de traitement changent.

9. Conservation et suppression du compte

Les données du compte et d’apprentissage synchronisées sont conservées tant que le compte est actif, sauf si une durée plus courte ou une demande valide antérieure s’applique. La suppression du compte efface les données du compte, les associations d’identité et le compte d’authentification. Les anciens signalements de contenu liés au compte en sont dissociés. Si vous obtenez ultérieurement un abonnement par l’intermédiaire d’un magasin d’applications, la suppression du compte ne résilie pas à elle seule cet abonnement.

Après la suppression, Patternly conserve un pseudonyme à sens unique calculé avec une clé secrète (un marqueur brouillé qui ne permet pas de retrouver votre identifiant sans cette clé), uniquement afin d’empêcher le rétablissement accidentel du compte supprimé, pendant {{privacy.deletionTombstoneRetentionDays}} jours à compter de la suppression initiale, sans renouvellement de cette période. Il demeure une donnée personnelle et n’est pas anonyme, mais l’identifiant d’origine attribué par le fournisseur de connexion n’est pas conservé. La base juridique est l’intérêt légitime du Responsable du traitement au sens de l’article 6, paragraphe 1, point f), du RGPD ; vous pouvez vous opposer à ce traitement au titre de l’article 21 du RGPD en écrivant à {{privacy.privacyEmail}}. Une preuve minimale de l’achèvement de la suppression, comprenant un identifiant technique d’opération et un numéro de confirmation, la date et le résultat, peut être conservée pendant {{privacy.deletionEvidenceRetentionMonths}} mois civils après l’achèvement afin de vérifier l’opération à l’aide du numéro de confirmation fourni par l’utilisateur. Elle ne contient aucune donnée d’apprentissage. Sa base juridique est l’intérêt légitime du Responsable du traitement, au sens de l’article 6, paragraphe 1, point f), du RGPD, à pouvoir démontrer que la suppression a été effectuée, conformément au principe de responsabilité énoncé à l’article 5, paragraphe 2, du RGPD ; vous pouvez également vous opposer à ce traitement. Patternly ne conserve pas de dossier général de lutte contre la fraude après la suppression. {{privacy.backupPurgeDisclosure}}

10. Vos droits

Sous réserve du droit applicable, vous pouvez demander l’accès et les informations prévues à l’article 15 du RGPD, la rectification, l’effacement, la limitation du traitement, la portabilité des données, ou vous opposer à un traitement fondé sur l’intérêt légitime (voir ci-dessous). Patternly ne se fonde sur le consentement que pour les totaux d’utilisation de l’application décrits à la section 13 ; vous pouvez retirer votre consentement à tout moment, sans affecter la licéité du traitement effectué auparavant. Contact : {{privacy.privacyEmail}}. Les demandes sont normalement gratuites. Patternly peut vérifier votre identité et doit répondre dans un délai d’un mois ; lorsque la loi le permet, ce délai peut être prolongé de deux mois au maximum après notification dans le premier mois et explication des motifs. Tout refus doit être motivé et expliquer les possibilités de réclamation et de recours judiciaire.

Droit d’opposition. Vous pouvez vous opposer à tout moment, pour des raisons tenant à votre situation particulière, aux traitements fondés sur l’intérêt légitime du Responsable du traitement (article 6, paragraphe 1, point f), du RGPD) énumérés à la section 13, notamment : la sécurité du compte et du service et la prévention des abus, les signalements de contenu, le marqueur de suppression de compte, la preuve de l’achèvement de la suppression, l’enregistrement de la version des Conditions que vous avez acceptée, les preuves conservées en vue de droits en justice et, si un abonnement est proposé, les statistiques agrégées sur les abonnements. Écrivez à {{privacy.privacyEmail}}. Patternly cesse alors le traitement, à moins de démontrer qu’il existe des motifs légitimes et impérieux qui prévalent sur vos intérêts, droits et libertés, ou que le traitement est nécessaire à la constatation, à l’exercice ou à la défense de droits en justice.

Patternly peut vous demander des informations complémentaires lorsqu’il ne peut pas vous identifier sans elles, par exemple si vous apprenez en mode invité. Vous pouvez introduire une réclamation auprès de l’autorité suivante : {{privacy.supervisoryAuthority}} ou auprès d’une autre autorité compétente, et exercer un recours juridictionnel. Patternly ne prend aucune décision fondée exclusivement sur un traitement automatisé produisant des effets juridiques ou des effets significatifs similaires.

11. Modifications et preuve de version

Chaque Politique publiée comporte une date d’entrée en vigueur et une version immuable. Les modifications importantes sont communiquées lorsque la loi l’exige. Tant que le compte existe, Patternly conserve une trace de la langue, de la version, de la date et de l’étendue de ce que l’utilisateur du compte a accepté ou dont il a pris connaissance (section 14).

12. Coordonnées du Responsable du traitement

{{privacy.registrationNumber}}. {{privacy.taxIdentifier}}. Zone dans laquelle Patternly est proposé : {{privacy.distributionTerritories}}.

13. Finalités du traitement et bases juridiques

{{privacy.processingRegisterDisclosure}}

14. Durées de conservation détaillées

{{privacy.retentionRegisterDisclosure}}`,
  termsOfService: String.raw`Conditions d’utilisation de Patternly

Entrée en vigueur : {{terms.effectiveDate}}. Version {{documentVersion}}. Les présentes Conditions constituent le contrat conclu entre vous et l’opérateur de Patternly (l’« Opérateur ») pour votre utilisation de Patternly. L’Opérateur est {{terms.operatorLegalName}}, {{terms.operatorBusinessForm}}, {{terms.operatorRegisteredAddress}}.

1. Acceptation des Conditions

En créant un compte ou en utilisant autrement les services Patternly associés à un compte, vous acceptez les présentes Conditions et reconnaissez avoir pris connaissance de la Politique de confidentialité distincte. Si vous n’acceptez pas ces Conditions, ne créez pas de compte. L’utilisation en mode invité ne nécessitant pas d’acceptation reste soumise au droit applicable et aux règles nécessaires au fonctionnement sûr de l’application.

2. Admissibilité

Vous devez avoir au moins {{terms.minimumUserAge}} ans pour créer un compte. Patternly ne propose pas de procédure de consentement d’un parent ou d’un tuteur ; les personnes plus jeunes ne peuvent donc pas créer de compte. La règle d’âge s’applique à {{terms.minimumUserAgeScope}}. Vous devez fournir des informations de compte exactes et protéger vos identifiants d’accès.

3. Le service

Patternly est un outil d’apprentissage indépendant pour s’exercer aux entretiens techniques et aux sujets liés aux certifications. Ce n’est ni un organisme officiel de certification, ni une autorité d’examen, ni un recruteur, ni une école, et il ne garantit ni emploi, ni résultat d’examen, ni compétence professionnelle.

Les fonctionnalités et le contenu peuvent évoluer à mesure que le service s’améliore. Les modifications importantes qui affectent un service payant actif ou vos droits légaux seront communiquées conformément au droit applicable.

4. Utilisation en mode invité et comptes

Certaines fonctionnalités peuvent être utilisées en mode invité et enregistrent alors des données sur l’appareil. Un compte peut permettre la récupération et la synchronisation des données prises en charge. Vous êtes responsable de l’activité sur votre compte qui résulte d’un manquement de votre part à la protection de vos identifiants d’accès. Vous n’êtes pas responsable des actes d’un tiers que vous n’auriez pas pu empêcher en faisant preuve d’une diligence raisonnable. Signalez sans délai tout accès non autorisé.

Le contrat relatif au service de compte est conclu pour une durée indéterminée et se poursuit jusqu’à sa résiliation par vous ou par l’Opérateur conformément aux présentes Conditions. La suppression de votre compte Patternly met fin au contrat de compte. Si vous achetez ultérieurement un abonnement par l’intermédiaire de Google Play, la suppression du compte ne résilie pas à elle seule cet abonnement.

Vous pouvez supprimer votre compte au moyen de la fonction de suppression disponible dans l’application. La Politique de confidentialité décrit les données concernées, les règles de conservation et les limites de la suppression.

5. Licence de l’application et du contenu

L’Opérateur vous accorde, pour la durée du contrat, un droit personnel, non exclusif et non transférable d’utiliser le service et son contenu pour votre propre apprentissage, sous réserve des présentes Conditions et du droit applicable. Patternly et ses contenus originaux restent protégés par le droit de la propriété intellectuelle.

Pour une application obtenue auprès d’Apple, le contrat de licence utilisateur final standard d’Apple pour les applications (Apple Standard Licensed Application End User License Agreement) s’applique séparément à la licence de l’application, sauf si l’Opérateur propose dans l’App Store son propre contrat de licence pour l’application. Les présentes Conditions régissent le service Patternly et ne remplacent pas les conditions impératives d’Apple.

6. Utilisation acceptable

N’utilisez pas le service de manière abusive, ne compromettez pas sa sécurité ou son fonctionnement, n’accédez pas au compte d’une autre personne, n’automatisez pas l’accès en dehors des fonctionnalités prises en charge, ne contournez pas les contrôles d’accès, n’extrayez ni ne redistribuez des parties substantielles du contenu et n’utilisez pas Patternly en violation de la loi ou des droits de tiers.

Vous pouvez citer de courts extraits dans la mesure permise par la loi, mais vous ne pouvez ni republier la banque de questions ni vendre l’accès au contenu Patternly sans autorisation écrite.


7. Premium et abonnements

Les nouveaux achats Premium sont actuellement désactivés ; aucune offre payante n’est donc en vigueur. Si les achats sont activés ultérieurement, l’offre envisagée est {{terms.premiumProductName}} (identifiant du produit {{terms.premiumProductIdentifier}}), un service numérique mensuel à renouvellement automatique sans période d’essai. Le prix envisagé en Pologne, taxes applicables comprises, est de {{terms.premiumPriceIncludingTaxes}} pour {{terms.premiumBillingPeriod}}, et chaque renouvellement est envisagé à {{terms.premiumRenewalPriceIncludingTaxes}} pour {{terms.premiumBillingPeriod}}. Il s’agit de prix prévisionnels, et non d’une offre actuelle ; les prix des autres pays ne sont pas confirmés. Avant que vous puissiez acheter, l’écran d’achat indiquera le vendeur, le prix en vigueur pour votre pays, la période de renouvellement, ce que comprend Premium, les modalités et le moment du paiement, le début du service et le fait que la commande entraîne une obligation de paiement. {{terms.premiumServiceScope}}

{{terms.merchantOfRecord}}. Si un abonnement est proposé ultérieurement et acheté par l’intermédiaire de Google Play, Google fournit le canal de paiement et de gestion des abonnements de ce magasin ; cela ne supprime pas la responsabilité de l’Opérateur concernant la conformité de Patternly ni vos recours légaux contre le professionnel responsable.

Tout abonnement ne se renouvellera que selon les conditions clairement présentées avant l’achat. Si vous en achetez ultérieurement un par l’intermédiaire de Google Play, vous pouvez arrêter les renouvellements futurs dans les paramètres des abonnements Google Play ; la suppression de l’application ou de votre compte Patternly ne résilie pas cet abonnement Google Play. Une hausse substantielle du prix n’est jamais acceptée par la simple poursuite de l’utilisation de Patternly ; elle exige le mécanisme légal applicable de consentement exprès, de nouvel achat ou de renouvellement.

Si vous achetez ultérieurement un abonnement par l’intermédiaire de Google Play, Google peut traiter les remboursements de transactions sur sa plateforme. Vous pouvez toujours adresser à l’Opérateur les réclamations relatives au service Patternly, à sa conformité ou à vos recours légaux de consommateur.

L’accès Premium commence immédiatement après l’achat uniquement si vous demandez expressément, au cours d’une étape distincte, que le service commence avant la fin du délai de rétractation de 14 jours ; ce choix n’est jamais présélectionné. Si vous vous rétractez après le début du service, vous pouvez être tenu de payer un montant proportionnel au service fourni jusqu’à la rétractation, lorsque le droit impératif le permet. Au cours de la même étape, vous reconnaissez également que vous perdrez votre droit de rétractation une fois le service entièrement exécuté. Le seul début du service ne vous fait pas perdre ce droit. Pour le reste, votre droit légal de rétractation demeure inchangé. Vous pouvez introduire une réclamation à tout moment ; le délai de 14 jours ne limite pas les réclamations.


8. Disponibilité et modifications

L’Opérateur s’efforce de maintenir Patternly disponible, mais ne garantit pas un accès ininterrompu ou exempt d’erreurs. La maintenance, les incidents de sécurité, les pannes de prestataires, les limites des appareils ou les exigences légales peuvent interrompre des fonctionnalités. Les données hors ligne et synchronisées peuvent ne pas toujours être disponibles de façon identique.

Si une fonctionnalité payante est substantiellement supprimée, l’Opérateur fournira tout recours exigé par le droit applicable de la consommation et les règles de la plateforme d’achat.

9. Signalements et communications

Si vous soumettez un signalement de contenu ou un message d’assistance, vous confirmez qu’il est licite et qu’il ne contient sciemment aucun élément que vous n’avez pas le droit de partager. Vous conservez vos droits sur votre message et autorisez l’Opérateur à l’utiliser uniquement dans la mesure nécessaire à l’examen du signalement, à votre assistance, à la protection du service et à l’exécution des obligations légales. La Politique de confidentialité décrit les traitements de données associés.

10. Suspension et résiliation

Vous pouvez cesser d’utiliser Patternly et supprimer votre compte à tout moment. Si un abonnement sur une plateforme est proposé ultérieurement, vous devrez peut-être le résilier séparément par l’intermédiaire de cette plateforme. L’Opérateur ne peut restreindre l’accès de manière proportionnée qu’en cas de manquement substantiel, de menace de sécurité vérifiée, d’utilisation illicite, de non-paiement ou d’exigence juridique contraignante. L’Opérateur ne peut résilier le contrat de compte qu’en cas de manquement substantiel auquel vous n’avez pas remédié après en avoir été averti, en cas d’utilisation illicite ou parce que le service Patternly est arrêté. L’Opérateur vous en informera au moins 30 jours à l’avance sur un support durable, sauf si la loi l’oblige à agir plus tôt, et remboursera toute somme payée pour la période postérieure à la résiliation.

Sauf si une action immédiate est nécessaire pour prévenir un préjudice ou respecter la loi, l’Opérateur expliquera le motif, donnera un préavis raisonnable et la possibilité de remédier au manquement. Vous pouvez contester la décision en écrivant à {{terms.complaintEmail}}. L’accès sera rétabli dès que le motif aura cessé. La suspension ne supprime pas les droits légaux relatifs à la conformité, au remboursement, à la restitution des données, aux réclamations ou à la résiliation. Si vous achetez ultérieurement un abonnement par l’intermédiaire de Google Play, la suspension n’arrête pas à elle seule ses futurs renouvellements.

11. Responsabilité et droits légaux

Patternly apporte un soutien à l’apprentissage et ne fournit aucun conseil professionnel, relatif à l’emploi ou aux examens, juridique, financier ou autre conseil réglementé. Vous restez responsable des décisions prises à l’aide du service et de la vérification des exigences auprès de l’autorité officielle compétente.

En règle générale, l’Opérateur n’exclut ni ne plafonne une responsabilité imposée par le droit impératif. Aucune disposition des présentes Conditions ne restreint les droits relatifs à la conformité des services numériques, aux mises à jour requises, à la réduction du prix, à la rétractation, à la résiliation, au remboursement, au traitement des réclamations, aux dommages corporels, au dol, à la faute lourde ni à toute autre responsabilité qui ne peut légalement être limitée.

12. Services de tiers

Patternly peut s’appuyer sur Google et sur des prestataires d’authentification, d’hébergement, de notification et de facturation. Leurs propres conditions peuvent régir votre relation avec eux. Les références à des organismes de certification et à des propriétaires de technologies identifient des sujets d’apprentissage et n’impliquent aucune approbation ni recommandation.

13. Droit applicable et litiges

Les présentes Conditions sont régies par {{terms.governingLaw}}. Si vous êtes un consommateur ayant votre résidence habituelle dans un autre pays de l’Espace économique européen, ce choix de la loi applicable ne vous prive pas de la protection que vous assurent les dispositions impératives de la loi de ce pays. La compétence juridictionnelle est déterminée par {{terms.competentCourts}}, sans vous priver des protections impératives des consommateurs ni du droit de saisir un tribunal accessible selon le droit applicable au lieu de votre résidence.

Avant d’introduire une action formelle, vous pouvez contacter l’Opérateur pour qu’il examine le problème. Cela ne limite aucun droit légal de réclamation, de saisine d’une autorité, de règlement extrajudiciaire ou d’action en justice.

14. Modifications du service, du prix et des Conditions

L’Opérateur ne peut modifier le service numérique sans coût supplémentaire que pour un motif valable indiqué ici : respect de la loi, sécurité, interopérabilité, correction de défauts ou amélioration des fonctions sans réduction du périmètre du service payant convenu. Toute modification défavorable sera expliquée sur un support durable au moins 30 jours à l’avance, sauf si une modification immédiate est strictement exigée par la loi ou par une menace de sécurité urgente.

Si une telle modification a une incidence négative sur votre accès au service ou sur son utilisation, et que cette incidence n’est pas mineure, vous pouvez résilier le contrat sans frais dans les 30 jours suivant la réception de l’information ou la modification, la date la plus tardive étant retenue, sauf si l’Opérateur vous permet de conserver sans frais supplémentaires la version non modifiée et conforme. Toute modification substantielle du prix exige le mécanisme applicable de consentement exprès, de nouvel achat ou de renouvellement ; la poursuite de l’utilisation ne vaut pas consentement tacite.

L’Opérateur ne peut modifier les présentes Conditions que pour l’un des motifs suivants : un changement de la loi, ou une décision contraignante d’une autorité ou d’une juridiction, qui affecte le service ; un changement du fonctionnement du service ou des fonctionnalités qu’il propose ; un changement de prestataires ou de canaux de vente ; la sécurité ou la prévention des abus ; ou la correction d’erreurs et de formulations ambiguës. L’Opérateur vous informe de la nouvelle version par e-mail ou dans l’application, sur un support durable, au moins 14 jours avant son entrée en vigueur, avec un résumé des changements. Si vous n’acceptez pas la nouvelle version, vous pouvez résilier le contrat avant son entrée en vigueur en supprimant votre compte et, si vous avez un abonnement, en résiliant son renouvellement. La version que vous avez acceptée reste à votre disposition sur un support durable.

15. Formation du contrat et preuve durable

Avant que vous créiez un compte ou effectuiez un achat, les présentes Conditions et les informations précontractuelles requises sont disponibles gratuitement dans un format que vous pouvez enregistrer. Le contrat est conclu lorsque vous accomplissez un acte non équivoque par lequel vous acceptez la version identifiée. Tout bouton de commande payante indique que la commande entraîne une obligation de paiement.

L’Opérateur confirme tout achat sur un support durable et conserve une trace de la version des Conditions, de l’offre, du prix, des conditions de renouvellement, de la date et de l’heure, de la langue et des consentements liés à la transaction.

16. Exigences techniques

{{terms.technicalRequirements}}. Une connexion Internet est nécessaire pour l’authentification du compte, la synchronisation et les communications avec l’Opérateur. Si des achats en magasin sont activés, une connexion sera également nécessaire pour les acheter ou les restaurer. Les fonctions hors ligne prises en charge peuvent se limiter aux données déjà disponibles sur l’appareil.

{{terms.supportCommitment}}. Les mises à jour nécessaires de sécurité et de conformité seront fournies pendant la période imposée par le contrat et le droit impératif.

17. Rétractation du consommateur

Si vous êtes un consommateur éligible, vous disposez généralement de 14 jours pour vous rétracter d’un contrat à distance sans motif. Envoyez une déclaration non équivoque à {{terms.withdrawalEmail}} ou à l’adresse postale de l’Opérateur avant l’expiration du délai. Vous pouvez indiquer : « Je me rétracte par la présente du contrat portant sur [service], commandé le [date], nom, adresse, date et signature en cas d’envoi sur papier. » Ce modèle est facultatif.

18. Conformité du service numérique

Patternly doit être conforme à sa description, au périmètre du service payant convenu, à ses fonctionnalités, à sa compatibilité, à son accessibilité, à sa continuité, à sa sécurité et aux mises à jour auxquelles vous pouvez raisonnablement vous attendre au titre du contrat et du droit impératif. Signalez toute non-conformité à {{terms.complaintEmail}}. Vous pouvez demander une mise en conformité dans un délai raisonnable et sans inconvénient majeur.

Lorsque les conditions légales sont réunies, vous pouvez demander au professionnel responsable une réduction proportionnelle du prix ou résilier le contrat et obtenir le remboursement applicable. Si vous avez acheté par l’intermédiaire de Google Play, ses outils de transaction ne remplacent pas ces recours.

19. Réclamations

Envoyez une réclamation à {{terms.complaintEmail}} ou à l’adresse postale de l’Opérateur. Dans la mesure du possible, identifiez le compte ou la transaction, décrivez le problème et le recours demandé, et n’envoyez pas de mots de passe. L’Opérateur confirmera la réception sur un support durable et répondra dans les 14 jours suivant la réception, sauf délai impératif plus court. Le délai de réponse de 14 jours n’est pas un délai pour déposer une réclamation.

20. Données après la résiliation

Lorsque le droit applicable vous confère le droit de récupérer du contenu non personnel que vous avez fourni ou créé, demandez-le à {{terms.complaintEmail}}. Sous réserve des exceptions légales, l’Opérateur fournit le contenu concerné gratuitement, sans entrave, dans un délai raisonnable et dans un format couramment utilisé et lisible par machine.

21. Règlement extrajudiciaire des litiges

La présente section concerne le règlement extrajudiciaire des litiges (REL) de consommation. {{terms.adrPosition}}. {{terms.adrEntity}}. Cela ne limite pas votre droit de contacter une autorité de protection des consommateurs ou un tribunal.

22. Opérateur et coordonnées

Opérateur : {{terms.operatorLegalName}}, {{terms.operatorBusinessForm}}. Adresse : {{terms.operatorRegisteredAddress}}. E-mail : {{terms.operatorEmail}}. Téléphone : {{terms.operatorPhone}}.

Zone dans laquelle Patternly est proposé : {{terms.distributionTerritories}}. {{terms.operatorRegistrationNumber}}. {{terms.operatorTaxIdentifier}}.`,
});
