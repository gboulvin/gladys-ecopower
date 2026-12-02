# Ecopower

Prix dynamiques de l'électricité du marché belge (coopérative flamande Ecopower), sous forme d'appareil Gladys, de déclencheurs de scène et d'un widget de tableau de bord.

## Fonctionnement

Le tarif dynamique d'Ecopower suit le marché belge « day-ahead ». Ecopower ne publie pas d'API publique : l'intégration lit donc les prix publics **ENTSO-E** et calcule des prix **indicatifs** : `(prix spot x facteur + marge) x (1 + TVA)`. Ce **n'est pas votre facture** : réglez le facteur, la marge et la TVA d'après votre contrat Ecopower. Le service ne concerne que la Belgique et demande une connexion Internet (cloud).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Ecopower** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

1. Créez un compte gratuit sur la [plateforme de transparence ENTSO-E](https://transparency.entsoe.eu/), puis demandez par e-mail un jeton d'API Web (voir leur guide). Le jeton apparaît dans **My Account Settings**.
2. Dans l'onglet **Configuration**, collez le jeton et réglez la TVA, le facteur du prix spot, la marge et les frais d'injection (c€/kWh), ainsi que le seuil « bon marché ». Enregistrez, puis cliquez sur **Tester la connexion**.

## Utilisation

Ajoutez l'appareil **Ecopower tariff** depuis l'onglet de découverte. Ses trois valeurs (EUR/kWh, historique conservé) sont le prix de consommation actuel, le prix d'injection actuel et le prix de l'heure suivante. Les prix sont demandés à ENTSO-E quand c'est nécessaire (environ toutes les 6 heures, et dès 13 h 30 jusqu'à la publication des prix de demain) ; rien n'est écrit sur le disque.

## Scènes et tableaux de bord

**Déclencheurs** (émis une fois par changement, jamais au démarrage) :

- _Le prix du marché devient négatif_ : variables `price`, `spot_price`.
- _Une période bon marché commence_ : le prix de consommation descend au seuil ou en dessous.
- _Les prix de demain sont publiés_ : variables `min_price`, `max_price`, `average_price`, `cheapest_start`.

**Actions :**

- _Actualiser les prix_ : sorties `slots`, `current_price`.
- _Trouver la période la moins chère_ : durée et horizon en entrée ; sorties `found`, `start`, `end`, `average_price`. Utilisez `found` comme condition.

**Widget** _Prix de l'électricité_ : prix actuel et heure suivante en direct, courbe sur 24 h, deux heures les moins chères et bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-ecopower/issues).
