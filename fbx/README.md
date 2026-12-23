# Sereno — movimentos em FBX

Personagem curandeiro (grilo bardo com violino) do Meu Jogo Arena 3D.
Ele **não ataca** (só cura), **não anda** e **não tem animação de dano**.
Os movimentos abaixo são as animações aprovadas nas prévias, gravadas
(baked) como animação de esqueleto a **30 fps** dentro dos arquivos FBX —
não são só imagem: é o modelo + rig + clip prontos pra importar no jogo.

## Arquivos

| Arquivo | Clip dentro do FBX | Duração | Loop |
|---|---|---|---|
| `sereno_idle.fbx` | `Sereno_Idle` | 3,60 s (108 frames) | sim |
| `sereno_cura.fbx` | `Sereno_Cura` | 3,02 s (91 frames) | sim |
| `sereno_especial.fbx` | `Sereno_Especial` | 3,53 s (106 frames) | sim |
| `sereno_vitoria.fbx` | `Sereno_Vitoria` | 3,53 s (106 frames) | sim |
| `sereno_derrota.fbx` | `Sereno_Derrota` | 4,80 s (144 frames) | não — toca 1 vez e segura a pose triste |
| `sereno_todos_movimentos.fbx` | os 5 clips acima no mesmo arquivo | — | conforme cada clip |

Cada FBX individual já contém o modelo completo (corpo + violino + arco +
rig + texturas embutidas), então dá pra usar qualquer um como personagem
principal e os outros só como fonte de animação. O
`sereno_todos_movimentos.fbx` é o pacote único com os 5 clips.
`sereno.blend` é o arquivo-fonte do Blender com as 5 actions, caso a
equipe queira ajustar. `auditoria_fbx.jpg` mostra frames renderizados a
partir dos FBX reimportados.

## Estrutura do modelo

- **67 ossos**: os 65 originais do rig Mixamo (`mixamorig:Hips`,
  `mixamorig:Head`, `mixamorig:LeftHand` etc.) + 2 ossos de prop:
  - `Sereno_Violino` — controla a mesh do violino (rígido, nunca entorta)
  - `Sereno_Arco` — controla a mesh do arco novo fino/rígido
  Os ossos de prop são raízes (não filhos das mãos): a trajetória deles
  já está gravada em cada clip seguindo a mão (inclusive na derrota v1,
  em que os props ficam nas mãos o tempo todo). Atenção: se a equipe fizer blend/mistura entre clips, violino e
  arco misturam pela curva deles, não grudam automaticamente na mão.
- **3 meshes**: `Sereno_Corpo` (14.354 triângulos, skin nos 65 ossos),
  `Sereno_Violino_Mesh` (1.073 triângulos, peso 100% no osso do violino)
  e `Sereno_Arco_Mesh` (vara + crina + talão, peso 100% no osso do arco).
  O arco velho do modelo original foi removido.
- **Texturas embutidas** no FBX (base color + normal + metallic/roughness)
  e também soltas na pasta `textures/`.
- **Escala**: personagem com ~1,0 m de altura, pés no chão (Y=0 no FBX),
  eixo Y pra cima, frente em -Z (padrão Unity/Unreal). FBX binário 7400,
  exportado do Blender 4.2.

## O que cada movimento faz

- **Idle** — parado tocando violino (menu e esperando o turno): arcada
  contínua, cabeça/tronco balançando leve no ritmo. Loop perfeito.
- **Cura** — toca mais forte, inclina o tronco e vira a cabeça pro aliado
  curado. Loop.
- **Especial (cura em área)** — toca bem mais forte, tronco/cabeça
  erguidos, balanço amplo. Loop.
- **Vitória** — comemora tocando, com pulinhos no lugar (root motion
  vertical de até ~2,5 cm), cabeça erguida. Loop.
- **Derrota** (v1 final) — a música desacelera e pesa, cabeça/ombros/
  tronco caem, a arcada quase para sobre as cordas e ele termina
  cabisbaixo respirando devagar, **segurando o violino e o arco com
  cuidado até o fim** (nada cai no chão). Não volta pro idle.

## O que NÃO está no FBX (efeitos do jogo)

Portal espiral roxo, anel verde, fluxos de música, notas, `+++`,
corações e confete são **efeitos de partículas/sprites do jogo**, como nas
prévias — não estão gravados no FBX. Tempos pra sincronizar:

- **Idle**: portal espiral roxo pequeno sobre o violino (onde o arco
  encosta nas cordas) + notas roxas/douradas saindo, o loop inteiro.
- **Cura** (3,02 s): portal cresce ~0,3–1,0 s; fluxo verde/dourado de
  música do violino até **1 aliado**, com `+++` e corações verdes no
  destino; efeito sai ~2,1–2,8 s.
- **Especial** (3,53 s): vórtice espiral roxo grande **com o anel/portal
  verde junto** acima da cabeça (uma coisa só, nada embaixo dos pés),
  abre ~0,5–1,4 s; **exatamente 4 fluxos** verde/dourados, um pra cada
  aliado, `+++` e corações em cada destino; sai ~2,5–3,3 s.
- **Vitória** (3,53 s): portal abre mais brilhante, explosão de notas
  roxas/douradas/verdes, corações e `+++` subindo, confete caindo;
  forte entre ~1,0–2,6 s.
- **Derrota** (4,80 s): portal encolhe, pisca fraco e enfraquece conforme
  a tristeza entra (~0,5–2,8 s); notas poucas, lentas e cinzentas
  caindo; um coraçõezinho verde tenta subir ~2,9–4,6 s e apaga.

## Limitações honestas

- **Cara triste desenhada e piscadas não fazem parte da derrota v1
  final nem estão gravadas no FBX** (o modelo não tem morph targets de
  pálpebra/boca; as versões v2/v3 com isso foram descartadas pelo dono).
  Nos movimentos ele não pisca.
- O violino original vinha grudado na malha do corpo com pesos em vários
  ossos (cabeça, ombro, dedos); aqui ele foi separado e preso rígido no
  osso `Sereno_Violino`, então **não entorta** em nenhum clip. O arco é
  geometria nova fina/rígida dentro da mão, encostando nas cordas.
- O movimento dos braços é propositalmente contido (igual às prévias)
  pra mão não atravessar o queixo e o violino não entrar no ombro.
- Na derrota, o afundamento do corpo da prévia foi reduzido (máx. 1 cm)
  pra bota não entrar no chão do jogo.
- Validado reimportando cada FBX no Blender: 67 ossos, 3 meshes, clip
  com a duração certa e posição do violino/arco conferindo com a prévia
  (erro de centro dos props < 0,1 mm nos frames amostrados). Não foi
  testado dentro do motor do jogo — importar e conferir escala/clip na
  engine continua sendo o passo final da equipe.
