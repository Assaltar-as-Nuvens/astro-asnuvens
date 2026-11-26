# Deploy — assaltarasnuvens.net.br

Site estático (Astro) rodando na instância **Sanko-App** (`i-08527db2185961dc0`, `34.232.136.225`),
num container Caddy dedicado, atrás do Caddy do Sanko.

## Arquitetura

```
Internet :80/:443
      │
      ▼
sanko-web-1  (Caddy, container do Sanko, é quem publica as portas)
      │  redes: sanko_default (172.18.0.0/16) + proxy (172.19.0.0/16)
      │  não tem bloco de site para o Astro — só roteia
      ▼
proxy (rede docker compartilhada)
      │
      ▼
asnuvens-web  (container Caddy dedicado, sem portas publicadas)
      │  escuta :8080 na rede interna — sem TLS
      │  escuta :443/:80 para emitir o próprio certificado (só será alcançável
      │  via :80 quando o Caddy do Sanko repassar, ver abaixo)
      ▼
/srv → ~/asnuvens/site  (build do Astro, 42 arquivos, 1.81 MiB)
```

### Por que o container separado precisa de um bloco no Caddy do Sanko

Só um processo pode ocupar as portas 80/443 do host. Com **dois** containers Caddy,
o certificado TLS do Astro **não pode** ser emitido pelo `asnuvens-web` — nunca chega
tráfego público nele. A emissão fica com o Caddy do Sanko, e o `asnuvens-web` entra
só como proxied backend, na rede interna.

Por isso o isolamento é **parcialmente verdadeiro**: o site tem container, filesystem,
config e volume de certificado próprios — mas o TLS é terminado no Caddy do Sanko.
Ver `LIMITAÇÃO` abaixo.

## Estrutura na instância

```
~/asnuvens/
├── src/                  # código (cópia; o repo GitHub é privado)
├── site/                 # ← o Caddy serve DAQUI (é o que se atualiza)
├── caddy/Caddyfile       # config do container do site
└── docker-compose.yml    # sobe o asnuvens-web
```

## Atualizar o site

```bash
# 1. no seu Mac: copiar o código
cd astro-asnuvens
tar --exclude=./node_modules --exclude=./.git --exclude=./dist --exclude=./.astro \
    --exclude=./.DS_Store --exclude=./.vscode -czf - . \
  | ssh sanko 'tar --warning=no-unknown-keyword -xzf - -C ~/asnuvens/src'

# 2. na instância: limpar AppleDouble e buildar em container
ssh sanko 'cd ~/asnuvens && find src -name "._*" -delete && \
  sudo docker run --rm -v ~/asnuvens/src:/app -w /app -u 1000:1000 \
    -e ASTRO_TELEMETRY_DISABLED=1 --memory 600m node:22-alpine \
    sh -c "npm ci --no-audit --no-fund && npx astro build"'

# 3. publicar
ssh sanko 'cd ~/asnuvens && sudo cp -a src/dist/. site/ && sudo chown -R ubuntu:ubuntu site'
```

O site é servido direto do disco — **não precisa reiniciar o container** para atualizar.

## Comandos úteis

```bash
ssh sanko 'cd ~/asnuvens && sudo docker compose ps'          # status
ssh sanko 'sudo docker logs asnuvens-web --tail 20'          # logs (TLS, erros)
ssh sanko 'cd ~/asnuvens && sudo docker compose restart'     # reiniciar
```

## Porta 3000 — decisão pendente

O Security Group `sg-0b1e05ce98e9b950f` expõe a **porta 3000**, mas a API do Sanko
usa somente `expose` (rede interna) e **nada escuta em 3000 no host** (`curl :3000` → 000).
Está aberta sem uso. Para fechar:

```bash
aws ec2 revoke-security-group-ingress --group-id sg-0b1e05ce98e9b950f \
  --protocol tcp --port 3000 --cidr 0.0.0.0/0 --profile joao_asp --region us-east-1
```

## LIMITAÇÃO — o deploy do Sanko pode apagar esta alteração

O `scripts/deploy.sh` do Sanko, a cada push em `main`, roda:

```bash
git fetch --prune origin main && git reset --hard origin/main
docker compose up -d --remove-orphans
```

Duas consequências:

1. Se o `~/sanko/Caddyfile` for editado (mesmo dentro do repo), o `reset --hard` reverte.
2. `--remove-orphans` remove containers que não pertencem ao projeto Composer `sanko`
   **na rede dele** — o `asnuvens-web` está na rede `proxy` e não é afetado, mas vale
   conferir após um deploy do Sanko:
   `ssh sanko 'sudo docker ps | grep asnuvens'`

A rede `proxy` sobrevive porque é `external: true` (criada fora do Compose).
