## 0.1.1 — 2026-12-17

Le skill mqttx-cli n’est plus livré avec le module : c’est une dépendance, à installer à part (Plugins → Skills). Sans lui, le module ne sert pas.

## 0.1.0 — 2026-12-16

- Premier module MQTT, par l’outil MQTTX CLI du poste : messages sauvegardés (topic, contenu, QoS, retain) à envoyer sur le broker de votre choix.
- Écoute d’un topic en direct : les messages s’affichent dès leur arrivée et peuvent être sauvegardés.
- Un compte par broker (mqtt, mqtts, ws, wss), avec ou sans identifiant.
- Le skill mqttx-cli d’EMQX (licence Apache 2.0) part avec le module. Prérequis : MQTTX CLI 1.11 ou plus.

