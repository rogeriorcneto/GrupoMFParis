# Item 1a — Diagnóstico de tarefas duplicadas (mesmo cliente + título + data agendada)

Gerado em 2026-12-02T15:05:27.014Z

**Resumo:** 499 grupos criados com menos de 60s de intervalo (disparo em dobro), 48 entre 1min e 1h, 13 entre 1h e 24h, 24 com mais de 24h (provável recorrência legítima, não duplicidade).

## Disparo em dobro quase certo — mesma tarefa gravada duas vezes em segundos (499 grupos)

| Cliente | IDs | Status | Criadas em | Intervalo | Origem | Criado por |
|---|---|---|---|---|---|---|
| 22473 | 10214 × 10215 | pendente/pendente | 12-01 11:37:04 / 12-01 11:37:04 | 0s | manual/manual | Eridiane Couto/Eridiane Couto |
| 22289 | 10212 × 10213 | pendente/pendente | 12-01 11:36:30 / 12-01 11:36:31 | 0s | manual/manual | Eridiane Couto/Eridiane Couto |
| 24595 | 9980 × 9981 | concluida/concluida | 11-24 17:04:12 / 11-24 17:04:12 | 1s | ?/? | ?/? |
| 24594 | 9973 × 9974 × 9975 × 9976 × 9977 | concluida/concluida/concluida/concluida/concluida | 11-24 16:26:42 / 11-24 16:26:42 / 11-24 16:26:42 / 11-24 16:26:46 / 11-24 16:26:56 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| 24216 | 9682 × 9683 × 9684 × 9685 | concluida/concluida/concluida/concluida | 11-11 18:59:59 / 11-11 18:59:59 / 11-11 18:59:59 / 11-11 18:59:59 | 0s | ?/?/?/? | ?/?/?/? |
| DISTRIBUIDORA MENEZES LTDA | 9669 × 9670 × 9671 × 9672 | concluida/concluida/concluida/concluida | 11-11 17:37:40 / 11-11 17:37:40 / 11-11 17:37:40 / 11-11 17:37:40 | 0s | ?/?/?/? | ?/?/?/? |
| DISTRIBUIDORA MENEZES LTDA | 9175 × 9174 × 9176 × 9177 | concluida/concluida/concluida/concluida | 10-30 16:35:38 / 10-30 16:35:38 / 10-30 16:35:38 / 10-30 16:35:38 | 0s | ?/?/?/? | ?/?/?/? |
| 23981 | 9089 × 9090 | concluida/concluida | 10-29 12:08:53 / 10-29 12:08:53 | 0s | ?/? | ?/? |
| 23431 | 8955 × 8956 | pendente/concluida | 10-23 16:44:18 / 10-23 16:44:18 | 0s | ?/? | ?/? |
| 23508 | 8933 × 8934 | pendente/pendente | 10-23 13:30:13 / 10-23 13:30:13 | 0s | ?/? | ?/? |
| 22691 | 8707 × 8708 | concluida/concluida | 10-15 19:34:42 / 10-15 19:34:42 | 0s | ?/? | ?/? |
| PICOLE DOM VERANNO LTDA | 8703 × 8704 × 8705 | concluida/concluida/concluida | 10-15 18:31:53 / 10-15 18:31:53 / 10-15 18:31:53 | 0s | ?/?/? | ?/?/? |
| 22743 | 8680 × 8681 | concluida/concluida | 10-13 13:26:26 / 10-13 13:27:00 | 34s | ?/? | ?/? |
| 23438 | 8663 × 8664 | concluida/concluida | 10-09 13:29:29 / 10-09 13:30:11 | 43s | ?/? | ?/? |
| 22605 | 8630 × 8631 | concluida/concluida | 10-06 17:24:50 / 10-06 17:24:50 | 0s | ?/? | ?/? |
| 23477 | 8585 × 8586 × 8587 | pendente/pendente/pendente | 09-29 19:33:04 / 09-29 19:33:04 / 09-29 19:33:08 | 0s | ?/?/? | ?/?/? |
| ACU DISTRIBUIDORA DE ALIMENTOS LTDA | 8569 × 8570 | pendente/pendente | 09-28 21:08:47 / 09-28 21:08:47 | 0s | ?/? | ?/? |
| GUTTOS INDUSTRIA E COMERCIO DE GELADOS COMESTIVEIS LTDA | 8555 × 8556 | pendente/concluida | 09-28 10:24:51 / 09-28 10:24:51 | 0s | ?/manual | ?/? |
| 22307 | 8530 × 8531 × 8532 | concluida/concluida/concluida | 09-24 13:35:20 / 09-24 13:35:39 / 09-24 13:45:09 | 19s | ?/?/? | ?/?/? |
| 23428 | 8527 × 8529 | pendente/pendente | 09-24 13:28:34 / 09-24 13:28:35 | 1s | ?/? | ?/? |
| 23404 | 8516 × 8517 × 8518 × 8519 | concluida/concluida/concluida/concluida | 09-18 13:52:46 / 09-18 13:53:11 / 09-18 13:57:01 / 09-18 14:02:12 | 24s | ?/?/?/? | ?/?/?/? |
| 22515 | 8510 × 8511 | concluida/concluida | 09-18 12:26:24 / 09-18 12:26:25 | 0s | ?/? | ?/? |
| 23352 | 8508 × 8509 | concluida/concluida | 09-18 12:24:27 / 09-18 12:24:28 | 0s | ?/? | ?/? |
| SORVETERIA SABOR TOTAL LTDA | 8491 × 8492 × 8493 | concluida/concluida/concluida | 09-15 11:51:24 / 09-15 11:51:53 / 09-15 12:10:22 | 29s | ?/?/? | ?/?/? |
| 23298 | 8466 × 8467 × 8468 | concluida/concluida/concluida | 09-04 19:01:31 / 09-04 19:02:07 / 09-04 19:02:29 | 22s | ?/?/? | ?/?/? |
| PADARIA E CONFEITARIA FLOR DE MAIO LTDA | 8443 × 8444 × 8445 × 8446 × 8447 | concluida/concluida/concluida/concluida/concluida | 09-03 16:37:54 / 09-03 16:37:54 / 09-03 16:41:54 / 09-03 16:42:01 / 09-03 16:43:44 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| 23263 | 8424 × 8425 | concluida/concluida | 09-02 12:27:39 / 09-02 12:27:46 | 6s | ?/? | ?/? |
| 22433 | 8420 × 8421 | concluida/concluida | 09-01 17:23:21 / 09-01 17:24:13 | 52s | ?/? | ?/? |
| 22414 | 8417 × 8418 | concluida/concluida | 09-01 16:38:08 / 09-01 16:38:18 | 9s | ?/? | ?/? |
| 22691 | 8413 × 8414 | concluida/concluida | 08-31 14:33:00 / 08-31 14:33:32 | 32s | ?/? | ?/? |
| 22573 | 8405 × 8406 × 8407 × 8408 | concluida/concluida/concluida/concluida | 08-27 20:13:38 / 08-27 20:14:19 / 08-27 20:14:36 / 08-27 20:17:11 | 17s | ?/?/?/? | ?/?/?/? |
| 22623 | 8400 × 8401 × 8402 | concluida/concluida/concluida | 08-27 18:40:48 / 08-27 18:41:45 / 08-27 18:42:08 | 23s | ?/?/? | ?/?/? |
| 22596 | 8397 × 8398 | concluida/concluida | 08-27 16:45:29 / 08-27 16:46:05 | 36s | ?/? | ?/? |
| PERGELATI COMERCIO DE ALIMENTOS LTDA | 8393 × 8394 | concluida/concluida | 08-27 13:48:09 / 08-27 13:48:57 | 48s | ?/? | ?/? |
| 22549 | 8371 × 8372 × 8374 | concluida/concluida/concluida | 08-25 16:12:24 / 08-25 16:12:57 / 08-25 16:19:58 | 33s | ?/?/? | ?/?/? |
| 22498 | 8361 × 8362 | concluida/concluida | 08-24 17:35:56 / 08-24 17:36:16 | 20s | ?/? | ?/? |
| 22630 | 8359 × 8360 | concluida/concluida | 08-24 17:27:35 / 08-24 17:28:07 | 32s | ?/? | ?/? |
| 22557 | 8337 × 8338 | concluida/concluida | 08-19 17:48:46 / 08-19 17:48:59 | 13s | ?/? | ?/? |
| 23136 | 8335 × 8336 | concluida/concluida | 08-19 17:11:55 / 08-19 17:11:55 | 0s | ?/? | ?/? |
| 22592 | 8318 × 8319 | concluida/concluida | 08-19 11:48:27 / 08-19 11:48:58 | 31s | ?/? | ?/? |
| VEP ALIMENTOS LTDA | 8290 × 8291 × 8292 × 8293 × 8295 | concluida/concluida/concluida/concluida/concluida | 08-14 17:37:02 / 08-14 17:37:30 / 08-14 17:37:39 / 08-14 17:40:30 / 08-14 18:05:59 | 9s | ?/?/?/?/? | ?/?/?/?/? |
| 22437 | 8227 × 8228 | concluida/concluida | 08-10 13:13:09 / 08-10 13:13:09 | 0s | ?/? | ?/? |
| 22850 | 8219 × 8220 | concluida/concluida | 08-07 17:10:21 / 08-07 17:10:58 | 37s | ?/? | ?/? |
| 22436 | 8196 × 8197 × 8198 × 8199 | concluida/concluida/concluida/concluida | 08-04 18:26:56 / 08-04 18:27:06 / 08-04 18:27:27 / 08-04 18:27:41 | 10s | ?/?/?/? | ?/?/?/? |
| MAIS AMOR ALIMENTOS CONGELADOS LTDA. | 8169 × 8168 | concluida/concluida | 07-28 14:06:39 / 07-28 14:06:39 | 0s | ?/? | ?/? |
| 22503 | 8160 × 8161 | concluida/concluida | 07-27 13:44:34 / 07-27 13:44:34 | 0s | ?/? | ?/? |
| 44.852.892 JOARLEY SOARES FERREIRA | 8117 × 8118 | concluida/concluida | 07-22 13:44:07 / 07-22 13:44:07 | 0s | ?/? | ?/? |
| 22340 | 8095 × 8094 | concluida/concluida | 07-20 19:20:18 / 07-20 19:20:18 | 0s | ?/? | ?/? |
| 22436 | 7997 × 7998 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| 22532 | 7994 × 7995 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| null | 7991 × 7992 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| 44.852.892 JOARLEY SOARES FERREIRA | 7987 × 7988 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| 22367 | 7983 × 7985 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| 22605 | 7981 × 7982 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| 22436 | 7971 × 7972 × 7973 × 7974 × 7975 × 7976 × 7977 × 7978 | concluida/concluida/concluida/concluida/concluida/concluida/concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 / 07-17 14:22:25 / 07-17 14:22:25 / 07-17 14:22:25 / 07-17 14:22:25 / 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/?/?/?/?/?/?/? | ?/?/?/?/?/?/?/? |
| PADARIA E CONFEITARIA FLOR DE MAIO LTDA | 7968 × 7970 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| 22436 | 7954 × 7955 × 7956 × 7957 | concluida/concluida/concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 / 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/?/?/? | ?/?/?/? |
| 44.852.892 JOARLEY SOARES FERREIRA | 7949 × 7950 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| SORVDOCE COMERCIAL DE ALIMENTOS LTDA | 7946 × 7948 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| 22273 | 7930 × 7931 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| 40.398.074 MOISES RODRIGUES DE ALMEIDA | 7769 × 7770 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| 22416 | 7739 × 7740 × 7741 × 7742 | concluida/concluida/concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 / 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/?/?/? | ?/?/?/? |
| 22416 | 7724 × 7725 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| 22416 | 7710 × 7711 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| 22437 | 7691 × 7693 | concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/? | ?/? |
| PICOLE DOM VERANNO LTDA | 7661 × 7662 × 7663 | concluida/concluida/concluida | 07-17 14:22:25 / 07-17 14:22:25 / 07-17 14:22:25 | 0s | ?/?/? | ?/?/? |
| 22278 | 7644 × 7645 | concluida/concluida | 07-17 14:22:24 / 07-17 14:22:24 | 0s | ?/? | ?/? |
| 22296 | 7638 × 7640 | concluida/concluida | 07-17 14:22:24 / 07-17 14:22:24 | 0s | ?/? | ?/? |
| 22291 | 7626 × 7627 | concluida/concluida | 07-17 14:22:24 / 07-17 14:22:24 | 0s | ?/? | ?/? |
| 22295 | 7620 × 7621 | concluida/concluida | 07-17 14:22:24 / 07-17 14:22:24 | 0s | ?/? | ?/? |
| 58.007.586 JOAO VITOR GONCALVES DE PAULA | 7604 × 7605 | concluida/concluida | 07-17 14:22:24 / 07-17 14:22:24 | 0s | ?/? | ?/? |
| 22565 | 7601 × 7603 | concluida/concluida | 07-17 14:22:24 / 07-17 14:22:24 | 0s | ?/? | ?/? |
| 22550 | 7565 × 7567 | concluida/concluida | 07-17 14:22:24 / 07-17 14:22:24 | 0s | ?/? | ?/? |
| 18747 | 7352 × 7369 × 7386 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18661 | 7351 × 7368 × 7385 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| VLAMAR INDUSTRIA E COMERCIO LTDA | 7350 × 7367 × 7384 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18715 | 7349 × 7366 × 7383 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18597 | 7348 × 7365 × 7382 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18704 | 7347 × 7364 × 7381 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18629 | 7346 × 7363 × 7380 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18598 | 7345 × 7362 × 7379 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| GERSON SILVA JUNIOR | 7344 × 7361 × 7378 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18648 | 7342 × 7359 × 7376 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18600 | 7341 × 7358 × 7375 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18601 | 7340 × 7357 × 7374 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18602 | 7339 × 7356 × 7373 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18603 | 7338 × 7355 × 7372 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18703 | 7337 × 7354 × 7371 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| 18694 | 7336 × 7353 × 7370 | concluida/concluida/concluida | 07-14 13:16:25 / 07-14 13:16:49 / 07-14 13:17:37 | 25s | ?/?/? | ?/?/? |
| SORVETES EXPRESSO INFINITY LTDA | 7333 × 7334 | concluida/concluida | 07-07 12:26:45 / 07-07 12:26:55 | 10s | ?/? | ?/? |
| 18451 | 7314 × 7315 × 7316 × 7318 | concluida/concluida/concluida/concluida | 06-24 18:35:37 / 06-24 18:35:41 / 06-24 18:36:00 / 06-24 18:43:59 | 3s | ?/?/?/? | ?/?/?/? |
| null | 7273 × 7274 | concluida/concluida | 06-21 15:39:25 / 06-21 15:39:25 | 0s | ?/? | ?/? |
| null | 7178 × 7194 | concluida/concluida | 06-21 15:39:25 / 06-21 15:39:25 | 0s | ?/? | ?/? |
| null | 7163 × 7227 | concluida/concluida | 06-21 15:39:25 / 06-21 15:39:25 | 0s | ?/? | ?/? |
| null | 7162 × 7235 | concluida/concluida | 06-21 15:39:25 / 06-21 15:39:25 | 0s | ?/? | ?/? |
| null | 7161 × 7220 | concluida/concluida | 06-21 15:39:25 / 06-21 15:39:25 | 0s | ?/? | ?/? |
| null | 7122 × 7125 | concluida/concluida | 06-21 15:39:25 / 06-21 15:39:25 | 0s | ?/? | ?/? |
| null | 7054 × 7063 | concluida/concluida | 06-21 15:39:25 / 06-21 15:39:25 | 0s | ?/? | ?/? |
| null | 7053 × 7061 | concluida/concluida | 06-21 15:39:25 / 06-21 15:39:25 | 0s | ?/? | ?/? |
| null | 7037 × 7038 | concluida/concluida | 06-21 15:39:25 / 06-21 15:39:25 | 0s | ?/? | ?/? |
| null | 6974 × 7156 × 7157 × 7158 | concluida/concluida/concluida/concluida | 06-21 15:39:24 / 06-21 15:39:25 / 06-21 15:39:25 / 06-21 15:39:25 | 0s | ?/?/?/? | ?/?/?/? |
| null | 6938 × 6939 | concluida/concluida | 06-21 15:39:24 / 06-21 15:39:24 | 0s | ?/? | ?/? |
| null | 6895 × 6928 × 6929 | concluida/concluida/concluida | 06-21 15:39:24 / 06-21 15:39:24 / 06-21 15:39:24 | 0s | ?/?/? | ?/?/? |
| null | 6883 × 6963 | concluida/concluida | 06-21 15:39:24 / 06-21 15:39:24 | 0s | ?/? | ?/? |
| null | 6843 × 6869 | concluida/concluida | 06-21 15:39:24 / 06-21 15:39:24 | 0s | ?/? | ?/? |
| null | 6832 × 6833 | concluida/concluida | 06-21 15:39:24 / 06-21 15:39:24 | 0s | ?/? | ?/? |
| ARKEO FOODS ALIMENTOS LTDA | 6793 × 6794 | concluida/concluida | 06-21 15:39:24 / 06-21 15:39:24 | 0s | ?/? | ?/? |
| null | 6740 × 6749 | concluida/concluida | 06-21 15:39:24 / 06-21 15:39:24 | 0s | ?/? | ?/? |
| null | 6513 × 6527 | concluida/concluida | 06-21 15:39:23 / 06-21 15:39:23 | 0s | ?/? | ?/? |
| 18436 | 6415 × 6427 | concluida/concluida | 06-21 15:39:23 / 06-21 15:39:23 | 0s | ?/? | ?/? |
| null | 6404 × 6407 | concluida/concluida | 06-21 15:39:23 / 06-21 15:39:23 | 0s | ?/? | ?/? |
| null | 6396 × 6473 | concluida/concluida | 06-21 15:39:23 / 06-21 15:39:23 | 0s | ?/? | ?/? |
| null | 6324 × 6406 × 6416 | concluida/concluida/concluida | 06-21 15:39:23 / 06-21 15:39:23 / 06-21 15:39:23 | 0s | ?/?/? | ?/?/? |
| PAO DA FAZENDA ALIMENTOS CONGELADOS LTDA | 6262 × 6399 | concluida/concluida | 06-21 15:39:22 / 06-21 15:39:23 | 1s | ?/? | ?/? |
| null | 6206 × 6313 | concluida/concluida | 06-21 15:39:22 / 06-21 15:39:23 | 0s | ?/? | ?/? |
| null | 6150 × 6158 × 6233 × 6234 | concluida/concluida/concluida/concluida | 06-21 15:39:22 / 06-21 15:39:22 / 06-21 15:39:22 / 06-21 15:39:22 | 0s | ?/?/?/? | ?/?/?/? |
| null | 6080 × 6088 | concluida/concluida | 06-21 15:39:21 / 06-21 15:39:21 | 0s | ?/? | ?/? |
| null | 5957 × 5958 | concluida/concluida | 06-21 15:39:21 / 06-21 15:39:21 | 0s | ?/? | ?/? |
| null | 5861 × 5862 | concluida/concluida | 06-21 15:39:21 / 06-21 15:39:21 | 0s | ?/? | ?/? |
| null | 5834 × 5835 × 5836 × 5837 × 5838 × 5844 | concluida/concluida/concluida/concluida/concluida/concluida | 06-21 15:39:21 / 06-21 15:39:21 / 06-21 15:39:21 / 06-21 15:39:21 / 06-21 15:39:21 / 06-21 15:39:21 | 0s | ?/?/?/?/?/? | ?/?/?/?/?/? |
| INDUSTRIA E COMERCIO DE BISCOITOS SERRAS DE MINAS LTDA | 5780 × 5781 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5737 × 5738 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5730 × 5814 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:21 | 0s | ?/? | ?/? |
| null | 5716 × 5717 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5715 × 5719 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5672 × 5678 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5668 × 5669 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5664 × 5677 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5654 × 5655 × 5656 | concluida/concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| 18421 | 5627 × 5628 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5626 × 5643 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5615 × 5622 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5614 × 5619 × 5620 | concluida/concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| null | 5595 × 5608 × 5609 × 5610 | concluida/concluida/concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/?/? | ?/?/?/? |
| null | 5583 × 5600 × 5603 | concluida/concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| null | 5581 × 5605 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5559 × 5599 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5554 × 5555 × 5557 | concluida/concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| null | 5548 × 5550 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5531 × 5546 × 5558 | concluida/concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| null | 5530 × 5547 × 5551 × 5565 | concluida/concluida/concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/?/? | ?/?/?/? |
| null | 5499 × 5503 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5472 × 5473 × 5474 | concluida/concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| null | 5459 × 5463 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5445 × 5450 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5440 × 5658 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 1s | ?/? | ?/? |
| null | 5431 × 5436 × 5437 | concluida/concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| null | 5425 × 5442 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5418 × 5438 × 5439 | concluida/concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| null | 5415 × 5422 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5408 × 5421 × 5424 | concluida/concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| null | 5397 × 5423 | concluida/concluida | 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5379 × 5657 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:20 | 1s | ?/? | ?/? |
| null | 5365 × 5382 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5356 × 5392 × 5393 | concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| null | 5348 × 5349 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5344 × 5345 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5336 × 5441 × 5443 | concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| null | 5334 × 5451 × 5453 × 5455 | concluida/concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/?/? | ?/?/?/? |
| null | 5333 × 5452 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5325 × 5326 × 5327 × 5338 | concluida/concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 / 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/?/?/? | ?/?/?/? |
| null | 5322 × 5347 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5321 × 5454 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:20 | 0s | ?/? | ?/? |
| null | 5304 × 5505 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:20 | 1s | ?/? | ?/? |
| null | 5302 × 5315 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5297 × 5301 × 5316 | concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/?/? | ?/?/? |
| null | 5283 × 5306 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5281 × 5282 × 5305 | concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/?/? | ?/?/? |
| null | 5274 × 5309 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5261 × 5262 × 5269 | concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/?/? | ?/?/? |
| null | 5256 × 5267 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5255 × 5257 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5252 × 5264 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5248 × 5253 × 5263 | concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/?/? | ?/?/? |
| null | 5229 × 5240 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5228 × 5241 × 5242 | concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/?/? | ?/?/? |
| null | 5213 × 5214 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5199 × 5200 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5197 × 5198 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5191 × 5207 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5187 × 5192 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5179 × 5464 × 5465 | concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/? | ?/?/? |
| null | 5172 × 5193 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5149 × 5152 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5139 × 5218 | concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5133 × 5173 × 5188 | concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/?/? | ?/?/? |
| null | 5100 × 5426 × 5427 × 5429 | concluida/concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:20 / 06-21 15:39:20 / 06-21 15:39:20 | 0s | ?/?/?/? | ?/?/?/? |
| null | 5099 × 5276 × 5277 × 5296 × 5311 | concluida/concluida/concluida/concluida/concluida | 06-21 15:39:19 / 06-21 15:39:19 / 06-21 15:39:19 / 06-21 15:39:19 / 06-21 15:39:19 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| null | 5090 × 5091 | concluida/concluida | 06-21 15:39:18 / 06-21 15:39:18 | 0s | ?/? | ?/? |
| null | 5077 × 5190 | concluida/concluida | 06-21 15:39:18 / 06-21 15:39:19 | 0s | ?/? | ?/? |
| null | 5028 × 5039 | concluida/concluida | 06-21 15:39:18 / 06-21 15:39:18 | 0s | ?/? | ?/? |
| null | 5021 × 5022 | concluida/concluida | 06-21 15:39:18 / 06-21 15:39:18 | 0s | ?/? | ?/? |
| null | 5010 × 5056 | concluida/concluida | 06-21 15:39:18 / 06-21 15:39:18 | 0s | ?/? | ?/? |
| null | 4992 × 4993 × 4994 × 5015 | concluida/concluida/concluida/concluida | 06-21 15:39:18 / 06-21 15:39:18 / 06-21 15:39:18 / 06-21 15:39:18 | 0s | ?/?/?/? | ?/?/?/? |
| null | 4975 × 5034 | concluida/concluida | 06-21 15:39:18 / 06-21 15:39:18 | 0s | ?/? | ?/? |
| null | 4875 × 4876 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4871 × 5045 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:18 | 1s | ?/? | ?/? |
| null | 4840 × 4841 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4828 × 5573 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:20 | 3s | ?/? | ?/? |
| null | 4813 × 4814 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| 18515 | 4797 × 4799 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4786 × 4887 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4782 × 4807 × 4820 | concluida/concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/?/? | ?/?/? |
| null | 4779 × 5097 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:19 | 1s | ?/? | ?/? |
| null | 4776 × 4777 × 4792 | concluida/concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/?/? | ?/?/? |
| null | 4768 × 4769 × 4810 | concluida/concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/?/? | ?/?/? |
| null | 4755 × 4757 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4730 × 4793 × 4806 | concluida/concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/?/? | ?/?/? |
| null | 4720 × 4721 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4717 × 4884 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4696 × 4765 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4678 × 4682 × 4685 × 4686 × 4688 × 4690 × 4692 | concluida/concluida/concluida/concluida/concluida/concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/?/?/?/?/?/? | ?/?/?/?/?/?/? |
| null | 4672 × 4673 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4625 × 4627 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4611 × 4622 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4607 × 4608 × 4609 × 4620 × 4630 | concluida/concluida/concluida/concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| null | 4605 × 4616 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4597 × 4599 × 4600 × 4602 × 4604 | concluida/concluida/concluida/concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| null | 4592 × 4593 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/? | ?/? |
| null | 4553 × 4883 | concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 | 1s | ?/? | ?/? |
| null | 4528 × 4529 × 4532 × 4536 | concluida/concluida/concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/?/?/? | ?/?/?/? |
| null | 4519 × 4816 × 4818 | concluida/concluida/concluida | 06-21 15:39:17 / 06-21 15:39:17 / 06-21 15:39:17 | 0s | ?/?/? | ?/?/? |
| null | 4484 × 4487 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4483 × 4968 × 4969 × 4985 × 4988 | concluida/concluida/concluida/concluida/concluida | 06-21 15:39:16 / 06-21 15:39:18 / 06-21 15:39:18 / 06-21 15:39:18 / 06-21 15:39:18 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| null | 4455 × 4456 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4445 × 4446 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4443 × 4444 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| 18583 | 4433 × 4453 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4432 × 4594 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:17 | 1s | ?/? | ?/? |
| null | 4429 × 4430 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4425 × 4426 × 4427 × 4457 | concluida/concluida/concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/?/?/? | ?/?/?/? |
| null | 4424 × 4431 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4423 × 4434 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4387 × 4388 × 4389 | concluida/concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/?/? | ?/?/? |
| null | 4385 × 4386 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4327 × 4328 × 4329 | concluida/concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/?/? | ?/?/? |
| null | 4314 × 4352 × 4353 × 4365 | concluida/concluida/concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/?/?/? | ?/?/?/? |
| null | 4287 × 4336 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4284 × 4285 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4246 × 4247 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4243 × 4244 × 4245 | concluida/concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/?/? | ?/?/? |
| null | 4234 × 4235 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4228 × 4252 | concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4215 × 4216 × 4217 × 4226 | concluida/concluida/concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/?/?/? | ?/?/?/? |
| null | 4207 × 4208 × 4209 | concluida/concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/?/? | ?/?/? |
| null | 4193 × 4194 × 4195 × 4196 × 4197 × 4198 | concluida/concluida/concluida/concluida/concluida/concluida | 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/?/?/?/?/? | ?/?/?/?/?/? |
| null | 4189 × 4190 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4178 × 4223 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4177 × 4224 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4176 × 4213 × 4219 × 4221 × 4222 | concluida/concluida/concluida/concluida/concluida | 06-21 15:39:15 / 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 / 06-21 15:39:16 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| null | 4168 × 4214 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:16 | 0s | ?/? | ?/? |
| null | 4131 × 4132 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4128 × 4129 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4121 × 4122 × 4123 | concluida/concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/?/? | ?/?/? |
| null | 4104 × 4111 × 4112 | concluida/concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/?/? | ?/?/? |
| null | 4093 × 4094 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4090 × 4127 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4079 × 4080 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4077 × 4078 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4074 × 4075 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4066 × 4067 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4053 × 4054 × 4055 | concluida/concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/?/? | ?/?/? |
| null | 4045 × 4046 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4039 × 4040 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4034 × 4035 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4030 × 4031 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4028 × 4029 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 4022 × 4044 × 4051 × 4052 | concluida/concluida/concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 / 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/?/?/? | ?/?/?/? |
| null | 4006 × 4008 × 4009 × 4010 × 4011 | concluida/concluida/concluida/concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 / 06-21 15:39:15 / 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| null | 4001 × 4002 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 3997 × 3999 × 4000 | concluida/concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/?/? | ?/?/? |
| null | 3995 × 3996 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 3982 × 3983 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 3978 × 3979 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 3942 × 3943 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 3940 × 3941 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 3930 × 3963 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 3899 × 3900 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 3898 × 3907 | concluida/concluida | 06-21 15:39:15 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 3890 × 3891 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3883 × 3884 × 3885 | concluida/concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/?/? | ?/?/? |
| null | 3876 × 3877 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3873 × 3874 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3868 × 3920 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:15 | 0s | ?/? | ?/? |
| null | 3857 × 3858 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3839 × 3840 × 3861 | concluida/concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/?/? | ?/?/? |
| null | 3836 × 5043 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:18 | 4s | ?/? | ?/? |
| null | 3825 × 3844 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3812 × 3813 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3793 × 3809 × 3810 × 3811 | concluida/concluida/concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/?/?/? | ?/?/?/? |
| null | 3788 × 3789 × 3790 × 3803 | concluida/concluida/concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/?/?/? | ?/?/?/? |
| null | 3779 × 3780 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3774 × 3816 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3759 × 3760 × 3761 | concluida/concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/?/? | ?/?/? |
| null | 3754 × 3755 × 3756 | concluida/concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/?/? | ?/?/? |
| null | 3738 × 3739 × 3763 × 3765 | concluida/concluida/concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/?/?/? | ?/?/?/? |
| null | 3720 × 3721 × 3727 | concluida/concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/?/? | ?/?/? |
| null | 3718 × 3752 × 3753 × 3773 | concluida/concluida/concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/?/?/? | ?/?/?/? |
| null | 3714 × 3715 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3709 × 3710 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3690 × 3691 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3685 × 3723 × 3724 × 3726 | concluida/concluida/concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/?/?/? | ?/?/?/? |
| DISTRIPANI COMERCIO DE ALIMENTOS LTDA | 3664 × 3666 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| DISTRIPANI COMERCIO DE ALIMENTOS LTDA | 3663 × 3665 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| DISTRIPANI COMERCIO DE ALIMENTOS LTDA | 3659 × 3662 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3658 × 3660 × 3661 | concluida/concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/?/? | ?/?/? |
| null | 3637 × 3767 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3621 × 3725 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3613 × 3614 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3611 × 3612 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3609 × 3610 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3596 × 3618 | concluida/concluida | 06-21 15:39:14 / 06-21 15:39:14 | 0s | ?/? | ?/? |
| null | 3581 × 3582 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3548 × 3549 × 3550 | concluida/concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/? | ?/?/? |
| null | 3546 × 3547 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3545 × 3872 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:14 | 1s | ?/? | ?/? |
| null | 3537 × 3538 × 3539 | concluida/concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/? | ?/?/? |
| null | 3532 × 3533 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3528 × 3529 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3526 × 3527 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3515 × 3516 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3505 × 3506 × 3507 | concluida/concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/? | ?/?/? |
| null | 3482 × 3487 × 3488 × 3489 × 3490 × 3496 × 3510 × 3511 | concluida/concluida/concluida/concluida/concluida/concluida/concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/?/?/?/?/?/? | ?/?/?/?/?/?/?/? |
| null | 3478 × 4211 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:16 | 3s | ?/? | ?/? |
| null | 3471 × 3472 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3450 × 3451 × 3462 | concluida/concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/? | ?/?/? |
| null | 3433 × 3476 × 3477 | concluida/concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/? | ?/?/? |
| null | 3413 × 3414 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3404 × 3405 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3398 × 3399 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3388 × 3389 × 3390 × 3391 | concluida/concluida/concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/?/? | ?/?/?/? |
| null | 3376 × 3377 × 3378 | concluida/concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/? | ?/?/? |
| null | 3362 × 3364 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3357 × 3359 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3347 × 3349 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3324 × 3360 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3322 × 3325 × 3371 | concluida/concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/? | ?/?/? |
| null | 3320 × 3385 | concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3293 × 3300 × 3301 × 3302 × 3303 × 3316 × 3317 × 3318 | concluida/concluida/concluida/concluida/concluida/concluida/concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/?/?/?/?/?/? | ?/?/?/?/?/?/?/? |
| null | 3292 × 3294 × 3295 × 3312 × 3313 | concluida/concluida/concluida/concluida/concluida | 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| null | 3291 × 3311 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3289 × 3306 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3288 × 3305 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:13 | 0s | ?/? | ?/? |
| null | 3286 × 3287 × 3310 | concluida/concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:13 | 0s | ?/?/? | ?/?/? |
| null | 3275 × 3276 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3268 × 3269 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3229 × 3230 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3226 × 3227 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3225 × 3234 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3215 × 3216 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3193 × 3194 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3186 × 3187 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3175 × 3184 × 3185 | concluida/concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/?/? | ?/?/? |
| null | 3154 × 3157 × 3158 × 3159 × 3160 | concluida/concluida/concluida/concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| null | 3147 × 3169 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3128 × 3129 × 3145 × 3146 | concluida/concluida/concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/?/?/? | ?/?/?/? |
| null | 3127 × 3143 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3124 × 3164 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3114 × 3115 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3090 × 3091 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3085 × 3086 × 3087 | concluida/concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/?/? | ?/?/? |
| null | 3079 × 3082 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3056 × 3057 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3052 × 3053 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3044 × 3045 × 3046 | concluida/concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/?/? | ?/?/? |
| null | 3037 × 3038 × 3039 | concluida/concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/?/? | ?/?/? |
| null | 3032 × 3033 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3018 × 3065 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 3014 × 3015 × 3016 × 3042 × 3043 | concluida/concluida/concluida/concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| null | 3013 × 3026 | concluida/concluida | 06-21 15:39:12 / 06-21 15:39:12 | 0s | ?/? | ?/? |
| null | 2986 × 2987 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2983 × 2984 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2981 × 2982 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2976 × 2977 × 2978 | concluida/concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/?/? | ?/?/? |
| null | 2974 × 2975 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2967 × 2968 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2949 × 2950 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2936 × 2937 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2931 × 2962 × 2973 | concluida/concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/?/? | ?/?/? |
| null | 2922 × 2927 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2909 × 2910 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2905 × 2907 × 2908 | concluida/concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/?/? | ?/?/? |
| null | 2898 × 2899 × 2935 | concluida/concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/?/? | ?/?/? |
| null | 2895 × 2932 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2892 × 2941 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2891 × 2893 × 2933 × 2934 | concluida/concluida/concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 / 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/?/?/? | ?/?/?/? |
| null | 2887 × 3061 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:12 | 1s | ?/? | ?/? |
| null | 2886 × 3064 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:12 | 1s | ?/? | ?/? |
| null | 2873 × 2874 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2871 × 2872 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2848 × 2850 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2835 × 2836 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2817 × 2818 × 2844 × 2845 | concluida/concluida/concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 / 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/?/?/? | ?/?/?/? |
| null | 2797 × 2798 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2795 × 2796 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2776 × 2800 × 2801 | concluida/concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/?/? | ?/?/? |
| null | 2771 × 2961 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2755 × 2756 × 2760 | concluida/concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/?/? | ?/?/? |
| null | 2751 × 2752 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2734 × 2735 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2709 × 2971 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2707 × 2985 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2668 × 2669 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2653 × 2654 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2642 × 2643 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2608 × 2609 | concluida/concluida | 06-21 15:39:11 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2575 × 2576 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| 18547 | 2562 × 2563 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| null | 2554 × 2613 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:11 | 0s | ?/? | ?/? |
| null | 2537 × 2538 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| 18575 | 2519 × 2520 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| 18554 | 2508 × 2509 × 2513 × 2515 | concluida/concluida/concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 / 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/?/?/? | ?/?/?/? |
| null | 2476 × 2478 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| null | 2473 × 2494 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| null | 2438 × 2439 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| null | 2434 × 2435 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| null | 2422 × 2442 × 2443 | concluida/concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/?/? | ?/?/? |
| null | 2420 × 2446 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| null | 2405 × 2408 × 2409 | concluida/concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/?/? | ?/?/? |
| null | 2378 × 2380 × 2381 × 2382 × 2383 × 2384 × 2392 | concluida/concluida/concluida/concluida/concluida/concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 / 06-21 15:39:10 / 06-21 15:39:10 / 06-21 15:39:10 / 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/?/?/?/?/?/? | ?/?/?/?/?/?/? |
| null | 2374 × 2394 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| null | 2369 × 2370 × 2371 | concluida/concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/?/? | ?/?/? |
| null | 2310 × 2311 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| null | 2300 × 2304 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/? | ?/? |
| null | 2296 × 2754 | concluida/concluida | 06-21 15:39:10 / 06-21 15:39:11 | 1s | ?/? | ?/? |
| null | 2254 × 2403 × 2404 | concluida/concluida/concluida | 06-21 15:39:09 / 06-21 15:39:10 / 06-21 15:39:10 | 0s | ?/?/? | ?/?/? |
| null | 2240 × 2472 | concluida/concluida | 06-21 15:39:09 / 06-21 15:39:10 | 1s | ?/? | ?/? |
| null | 2164 × 2261 × 2262 × 2263 | concluida/concluida/concluida/concluida | 06-21 15:39:09 / 06-21 15:39:09 / 06-21 15:39:09 / 06-21 15:39:09 | 0s | ?/?/?/? | ?/?/?/? |
| null | 2156 × 2544 | concluida/concluida | 06-21 15:39:09 / 06-21 15:39:10 | 2s | ?/? | ?/? |
| null | 2154 × 2264 × 2266 | concluida/concluida/concluida | 06-21 15:39:09 / 06-21 15:39:09 / 06-21 15:39:09 | 0s | ?/?/? | ?/?/? |
| null | 2153 × 2269 | concluida/concluida | 06-21 15:39:09 / 06-21 15:39:09 | 1s | ?/? | ?/? |
| null | 2133 × 2135 | concluida/concluida | 06-21 15:39:09 / 06-21 15:39:09 | 0s | ?/? | ?/? |
| null | 2077 × 2804 | concluida/concluida | 06-21 15:39:09 / 06-21 15:39:11 | 3s | ?/? | ?/? |
| null | 2069 × 2070 × 2071 × 2072 × 2075 | concluida/concluida/concluida/concluida/concluida | 06-21 15:39:09 / 06-21 15:39:09 / 06-21 15:39:09 / 06-21 15:39:09 / 06-21 15:39:09 | 0s | ?/?/?/?/? | ?/?/?/?/? |
| null | 2067 × 2074 | concluida/concluida | 06-21 15:39:09 / 06-21 15:39:09 | 0s | ?/? | ?/? |
| 23420 | 2046 × 2047 | concluida/concluida | 06-21 15:39:09 / 06-21 15:39:09 | 0s | ?/? | ?/? |
| 23420 | 2043 × 2045 | concluida/concluida | 06-21 15:39:09 / 06-21 15:39:09 | 0s | ?/? | ?/? |
| null | 1976 × 1977 × 1978 × 1979 | concluida/concluida/concluida/concluida | 06-21 15:39:08 / 06-21 15:39:08 / 06-21 15:39:08 / 06-21 15:39:08 | 0s | ?/?/?/? | ?/?/?/? |
| 18515 | 1969 × 1970 × 1972 | concluida/concluida/concluida | 06-21 15:39:08 / 06-21 15:39:08 / 06-21 15:39:08 | 0s | ?/?/? | ?/?/? |
| PAO DA FAZENDA ALIMENTOS CONGELADOS LTDA | 1963 × 1964 | concluida/concluida | 06-21 15:39:08 / 06-21 15:39:08 | 0s | ?/? | ?/? |
| 23420 | 1935 × 1936 | concluida/concluida | 06-21 15:39:08 / 06-21 15:39:08 | 0s | ?/? | ?/? |
| 18554 | 1930 × 1934 | concluida/concluida | 06-21 15:39:08 / 06-21 15:39:08 | 0s | ?/? | ?/? |
| null | 1897 × 3384 × 3386 | concluida/concluida/concluida | 06-21 15:39:08 / 06-21 15:39:13 / 06-21 15:39:13 | 0s | ?/?/? | ?/?/? |
| null | 1871 × 1872 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| INDUSTRIA E COMERCIO DE BISCOITOS SERRAS DE MINAS LTDA | 1853 × 1855 × 1857 | concluida/concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/?/? | ?/?/? |
| null | 1846 × 1847 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| null | 1842 × 1843 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| null | 1800 × 2028 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:09 | 1s | ?/? | ?/? |
| null | 1791 × 1792 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| DISTRIPANI COMERCIO DE ALIMENTOS LTDA | 1742 × 1743 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| 23420 | 1702 × 1703 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| null | 1700 × 1701 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| 18449 | 1686 × 1687 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| 18515 | 1684 × 1689 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| null | 1678 × 1679 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| null | 1648 × 1956 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:08 | 2s | ?/? | ?/? |
| null | 1647 × 1845 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 1s | ?/? | ?/? |
| 18582 | 1638 × 1639 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| XODO DE MINAS INDUSTRIA E COMERCIO DE ALIMENTOS LTDA | 1625 × 1626 | concluida/concluida | 06-21 15:39:07 / 06-21 15:39:07 | 0s | ?/? | ?/? |
| null | 1579 × 1704 | concluida/concluida | 06-21 15:39:06 / 06-21 15:39:07 | 1s | ?/? | ?/? |
| null | 1550 × 1810 | concluida/concluida | 06-21 15:39:06 / 06-21 15:39:07 | 1s | ?/? | ?/? |
| 18547 | 1539 × 1540 | concluida/concluida | 06-21 15:39:06 / 06-21 15:39:06 | 0s | ?/? | ?/? |
| DU CASTRO SORVETES LTDA | 1482 × 1483 × 1484 | concluida/concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/?/? | ?/?/? |
| 23390 | 1478 × 1479 × 1480 | concluida/concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/?/? | ?/?/? |
| 18363 | 1474 × 1475 × 1476 | concluida/concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/?/? | ?/?/? |
| null | 1405 × 1406 | concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/? | ?/? |
| DU CASTRO SORVETES LTDA | 1395 × 1396 | concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/? | ?/? |
| 18339 | 1392 × 1393 | concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/? | ?/? |
| V & R SORVETES E PICOLES QUERO + BH LTDA | 1387 × 1388 | concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/? | ?/? |
| null | 1383 × 1384 × 1385 | concluida/concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/?/? | ?/?/? |
| null | 1372 × 1373 | concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/? | ?/? |
| null | 1361 × 1362 × 1363 | concluida/concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/?/? | ?/?/? |
| null | 1355 × 1356 × 1357 | concluida/concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/?/? | ?/?/? |
| null | 1343 × 1344 | concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/? | ?/? |
| 18465 | 1338 × 1339 | concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/? | ?/? |
| null | 1298 × 1804 | concluida/concluida | 06-21 15:39:05 / 06-21 15:39:07 | 3s | ?/? | ?/? |
| 23420 | 1249 × 1250 | concluida/concluida | 06-21 15:39:05 / 06-21 15:39:05 | 0s | ?/? | ?/? |
| null | 1181 × 1182 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| null | 1130 × 1131 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| null | 1088 × 1138 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| DU CASTRO SORVETES LTDA | 1051 × 1052 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| null | 1043 × 1044 × 1105 | concluida/concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/?/? | ?/?/? |
| null | 1036 × 1046 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| null | 1011 × 1012 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| null | 1005 × 1007 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| null | 999 × 1000 × 1001 × 1004 | concluida/concluida/concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 / 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/?/?/? | ?/?/?/? |
| null | 998 × 1002 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| 18431 | 993 × 994 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| ACAIFOOD JANAS LTDA | 992 × 1156 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| FJN ACAIS E SORVETES LTDA | 988 × 990 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| null | 972 × 973 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| REAL SABORES SORVETES LTDA | 955 × 956 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| MS PRODUTOS ALIMENTICIOS LTDA | 946 × 947 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| Laticinios Santa Maria | 907 × 908 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| 18452 | 904 × 905 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| 18465 | 887 × 889 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| null | 875 × 876 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| FJN ACAIS E SORVETES LTDA | 873 × 989 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |
| null | 713 × 714 | concluida/concluida | 06-21 15:39:04 / 06-21 15:39:04 | 0s | ?/? | ?/? |

## Suspeitos — intervalo de 1min a 1h (48 grupos)

| Cliente | IDs | Status | Criadas em | Intervalo | Origem | Criado por |
|---|---|---|---|---|---|---|
| 24528 | 10182 × 10183 | pendente/pendente | 11-26 13:34:54 / 11-26 13:37:05 | 131s | manual/manual | Eridiane Couto/Eridiane Couto |
| 24609 | 10016 × 10019 | concluida/concluida | 11-25 19:36:45 / 11-25 20:12:11 | 2126s | ?/? | ?/? |
| 23537 | 9936 × 9937 | concluida/concluida | 11-19 14:01:14 / 11-19 14:03:44 | 150s | ?/? | ?/? |
| 23364 | 9746 × 9747 | concluida/concluida | 11-12 19:14:58 / 11-12 19:27:32 | 753s | ?/? | ?/? |
| 22291 | 9535 × 9546 | concluida/concluida | 11-09 17:23:04 / 11-09 17:46:20 | 1397s | ?/? | ?/? |
| 44.852.892 JOARLEY SOARES FERREIRA | 9366 × 9371 | concluida/concluida | 11-05 14:40:58 / 11-05 14:45:15 | 257s | ?/? | ?/? |
| E. S. DA SILVA - DISTRIBUIDOR DE EMBALAGENS E FRIOS | 9361 × 9362 | concluida/concluida | 11-04 20:31:23 / 11-04 20:58:08 | 1605s | ?/? | ?/? |
| Martins e Figueredo Distribuidora LTDA | 9330 × 9358 | concluida/concluida | 11-04 18:41:08 / 11-04 19:40:50 | 3582s | ?/? | ?/? |
| 22575 | 9329 × 9372 × 9380 | concluida/concluida/concluida | 11-04 18:38:20 / 11-05 16:44:55 / 11-05 17:14:24 | 1769s | ?/?/? | ?/?/? |
| 24087 | 9191 × 9192 | concluida/concluida | 11-04 12:32:30 / 11-04 12:34:18 | 107s | ?/? | ?/? |
| SORVETES EXPRESSO INFINITY LTDA | 9185 × 9186 × 9187 | concluida/concluida/concluida | 11-04 04:16:47 / 11-04 04:18:37 / 11-04 04:19:44 | 66s | ?/?/? | ?/?/? |
| 22507 | 9072 × 9073 | concluida/concluida | 10-28 19:12:06 / 10-28 19:14:05 | 120s | ?/? | ?/? |
| 22691 | 9039 × 9040 × 9076 | concluida/concluida/concluida | 10-28 12:57:44 / 10-28 12:58:48 / 10-28 20:33:46 | 64s | ?/?/? | ?/?/? |
| 24541 | 8929 × 8931 | pendente/pendente | 10-23 12:59:40 / 10-23 13:14:49 | 909s | ?/? | ?/? |
| 23514 | 8927 × 8984 × 8985 | pendente/concluida/concluida | 10-23 12:25:12 / 10-26 16:43:19 / 10-26 16:46:46 | 206s | ?/?/? | ?/?/? |
| QUALLITY PAN COMERCIO DE ALIMENTOS LTDA | 8893 × 8895 × 8896 | pendente/pendente/pendente | 10-22 13:52:19 / 10-22 14:08:43 / 10-22 14:41:03 | 983s | ?/?/? | ?/?/? |
| NUNES SORVETES LTDA | 8872 × 8873 | concluida/concluida | 10-21 19:07:32 / 10-21 19:11:19 | 227s | ?/? | ?/? |
| 23445 | 8843 × 8868 × 8869 | pendente/concluida/pendente | 10-21 17:14:42 / 10-21 18:34:58 / 10-21 18:41:25 | 387s | ?/?/? | ?/?/? |
| 23441 | 8741 × 8742 | pendente/pendente | 10-16 18:59:51 / 10-16 19:32:50 | 1979s | ?/? | ?/? |
| 22299 | 8719 × 8721 | concluida/concluida | 10-16 15:16:13 / 10-16 15:21:58 | 346s | ?/? | ?/? |
| 25027 | 8668 × 8669 | pendente/pendente | 10-09 14:01:33 / 10-09 14:04:51 | 199s | manual/manual | ?/? |
| 23437 | 8665 × 8666 | pendente/pendente | 10-09 13:49:16 / 10-09 13:50:48 | 92s | ?/? | ?/? |
| 23439 | 8659 × 8660 × 8661 | pendente/pendente/pendente | 10-09 13:08:07 / 10-09 13:13:09 / 10-09 13:15:20 | 130s | ?/?/? | ?/?/? |
| 23445 | 8653 × 8654 | pendente/pendente | 10-08 18:50:47 / 10-08 18:52:28 | 100s | ?/? | ?/? |
| EMBALLA MIX COMERCIO DE EMBALAGENS GERAIS LTDA | 8648 × 8649 | pendente/pendente | 10-08 17:35:53 / 10-08 17:41:57 | 364s | ?/? | ?/? |
| 23469 | 8563 × 8564 | pendente/pendente | 09-28 13:57:34 / 09-28 14:03:29 | 354s | ?/? | ?/? |
| PAO DE QUEIJO VO REGINA LTDA | 8512 × 8513 | concluida/concluida | 09-18 12:56:09 / 09-18 12:58:26 | 136s | ?/? | ?/? |
| 22304 | 8488 × 8489 | concluida/concluida | 09-14 13:16:57 / 09-14 13:23:31 | 393s | ?/? | ?/? |
| 23298 | 8481 × 8482 | concluida/concluida | 09-10 14:29:57 / 09-10 14:57:49 | 1672s | ?/? | ?/? |
| 22327 | 8476 × 8477 | concluida/concluida | 09-09 11:53:20 / 09-09 12:09:43 | 983s | ?/? | ?/? |
| COMERCIO DE EMBALAGENS PRECO BAIXO LTDA | 8463 × 8464 | concluida/concluida | 09-04 17:37:49 / 09-04 18:02:10 | 1461s | ?/? | ?/? |
| KAVA INDUSTRIA E COMERCIO DE INGREDIENTES PARA ALIMENTOS LTDA | 8459 × 8460 | concluida/concluida | 09-04 12:49:58 / 09-04 12:53:16 | 198s | ?/? | ?/? |
| MAIS AMOR ALIMENTOS CONGELADOS LTDA. | 8457 × 8458 | concluida/concluida | 09-04 12:08:41 / 09-04 12:13:31 | 290s | ?/? | ?/? |
| 22392 | 8440 × 8441 | concluida/concluida | 09-03 14:24:11 / 09-03 14:26:46 | 154s | ?/? | ?/? |
| 22638 | 8433 × 8434 | concluida/concluida | 09-02 17:05:55 / 09-02 17:38:43 | 1969s | ?/? | ?/? |
| 22691 | 8415 × 8416 | concluida/concluida | 08-31 14:33:46 / 08-31 14:34:49 | 63s | ?/? | ?/? |
| SUMMER SHAKE ACAI LTDA | 8403 × 8404 | concluida/concluida | 08-27 19:37:34 / 08-27 19:42:34 | 300s | ?/? | ?/? |
| 22589 | 8390 × 8391 | concluida/concluida | 08-27 12:00:39 / 08-27 12:02:52 | 133s | ?/? | ?/? |
| CCM INDUSTRIA E COMERCIO DE ALIMENTOS LTDA | 8366 × 8367 | concluida/concluida | 08-25 13:08:30 / 08-25 13:10:42 | 132s | ?/? | ?/? |
| MAIS AMOR ALIMENTOS CONGELADOS LTDA. | 8363 × 8364 | concluida/concluida | 08-24 18:43:56 / 08-24 18:46:36 | 160s | ?/? | ?/? |
| 23232 | 8303 × 8304 | concluida/concluida | 08-18 12:39:49 / 08-18 12:41:24 | 95s | ?/? | ?/? |
| DU CASTRO SORVETES LTDA | 8279 × 8281 | concluida/concluida | 08-13 16:44:58 / 08-13 16:52:23 | 445s | ?/? | ?/? |
| 22587 | 8273 × 8277 | concluida/concluida | 08-13 14:36:49 / 08-13 14:54:02 | 1033s | ?/? | ?/? |
| 22305 | 8247 × 8248 | concluida/concluida | 08-12 13:15:51 / 08-12 13:18:16 | 145s | ?/? | ?/? |
| SORVETES VERONA LTDA | 8236 × 8237 | concluida/concluida | 08-10 18:55:05 / 08-10 18:57:50 | 165s | ?/? | ?/? |
| DISTRIPANI COMERCIO DE ALIMENTOS LTDA | 8205 × 8206 | concluida/concluida | 08-05 19:40:07 / 08-05 19:41:46 | 98s | ?/? | ?/? |
| 22383 | 8131 × 8132 | concluida/concluida | 07-22 15:06:18 / 07-22 15:08:14 | 115s | ?/? | ?/? |
| 18436 | 7323 × 7324 × 7325 | concluida/concluida/concluida | 06-29 13:37:53 / 06-29 13:39:37 / 06-29 13:46:21 | 105s | ?/?/? | ?/?/? |
