# Ratoscord Mobile — Setup da CI e Release

Monorepo com as 3 peças do Ratoscord mobile (Android-first):

| Pasta | O que é | Vira |
|-------|---------|------|
| `core/` | Runtime + plugins + badges (TypeScript) | `ratoscord.min.js` |
| `loader/` | Instalador **sem root** (LSPatch) | `ratoscord-manager.apk` |
| `xposed/` | Módulo que injeta o bundle no Discord | `ratoscord-xposed.apk` |

O usuário final só baixa **`ratoscord-manager.apk`**. O Manager baixa o módulo + o Discord e gera um Discord modificado, tudo sem root.

---

## 1. Criar o repositório no GitHub

```bash
cd ~/ratoscord-mobile
git init
git add .
git commit -m "Ratoscord mobile: fork inicial do Revenge (core + loader + xposed)"
git branch -M main
git remote add origin git@github.com:ratos-org/ratoscord.git
git push -u origin main
```

O workflow usa o repositório onde roda como origem dos downloads. Builds locais usam `ratos-org/ratoscord` por padrão; substitua com `-PreleaseRepo=usuario/repositorio` para testar outro repositório.

## 2. Gerar a keystore de assinatura (uma vez)

```bash
keytool -genkey -v -keystore ratoscord.jks \
  -alias ratoscord -keyalg RSA -keysize 2048 -validity 10000
```

Guarde a senha e o alias. **Nunca** commite o `.jks` (já está no `.gitignore`).

Gere o base64 pra colocar no secret:

```bash
base64 -w0 ratoscord.jks   # copie a saída
```

## 3. Adicionar os secrets no GitHub

Repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Valor |
|--------|-------|
| `KEYSTORE` | o base64 do passo 2 |
| `KEYSTORE_PASSWORD` | senha da store |
| `KEYSTORE_ENTRY_ALIAS` | o alias (ex: `ratoscord`) |
| `KEYSTORE_ENTRY_PASSWORD` | senha da chave |

(`GITHUB_TOKEN` é automático, não precisa criar.)

## 4. Rodar o build

**Actions → Release → Run workflow** → informe a versão (ex: `1.0.0`).

Sai uma release `v1.0.0` com os 3 artefatos. A partir daí, o app se auto-atualiza puxando a `latest`.

---

## Notas / pontos a validar no 1º run

- **Bundle**: a CI distribui JavaScript minificado, sem prender a release a uma versão do bytecode Hermes. O módulo Android inclui uma cópia para o Discord iniciar sem esperar pelo download.
- **Ícones**: o Manager usa o símbolo oficial R-TOS. Com **Ícone personalizado** ativado, o instalador aplica o mesmo símbolo ao launcher do Discord modificado.
- **Convite**: `discord.gg/UUs9NYbV4` já configurado no Manager e no core.
