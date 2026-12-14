# Ratoscord

<img src="core/assets/wordmark/ratos-tos.svg" alt="R-TOS" width="220">

Mod do Discord para Android com identidade R-TOS, mantido por [bugaram](https://github.com/bugaram). Baseado na linhagem Vendetta → Bunny → Revenge.

> O Discord mobile é React Native (não Electron como o desktop). Por isso os plugins do desktop **não** são portados direto — são reescritos pro ambiente RN.

## Estrutura (monorepo)

```
core/     runtime + plugins + badges (TypeScript)  → ratoscord.min.js
loader/   instalador SEM ROOT via LSPatch (Kotlin)  → ratoscord-manager.apk
xposed/   módulo injetor do bundle (Kotlin)         → ratoscord-xposed.apk
```

Fluxo: **core** publica o bundle → **xposed** carrega ele dentro do Discord → **manager** baixa o módulo e repatcha o Discord (sem root).

## Build / Release

Tudo via GitHub Actions. Veja **[docs/CI_SETUP.md](docs/CI_SETUP.md)**.

## Instalação (usuário final)

Baixe o **`ratoscord-manager.apk`** da [última release](https://github.com/ratos-org/ratoscord/releases/latest), instale, e use o Manager pra instalar o Ratoscord. Sem root.

O tema **R-TOS** vem no app e pode ser selecionado em **Ratoscord → Temas**. Os plugins opcionais só carregam quando ativados. **Letras no status** usa o LRCLIB; **Mais conexões** e **Ocultar insígnias** funcionam localmente.

## Comunidade

[Discord](https://discord.gg/UUs9NYbV4)
