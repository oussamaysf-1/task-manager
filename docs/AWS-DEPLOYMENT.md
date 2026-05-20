# Déploiement AWS — Todo Task Manager

Guide pas à pas pour héberger l’application sur AWS selon l’architecture cible :

```
Navigateur → CloudFront (HTTPS)
              ├─ fichiers statiques → S3 (React)
              └─ /api/*             → ALB → EC2
                                    ├─ :8080  task-service  (/api/tasks*)
                                    └─ :8081  auth-service  (/api/auth*)
              RDS PostgreSQL (:5432) ← authdb + taskdb
```

> **Correspondance avec votre code** : le schéma mentionne parfois `user-service` ; dans ce projet c’est **`auth-service`** sur le port **8081** avec le préfixe **`/api/auth`**.

---

## Prérequis

| Outil | Usage |
|-------|--------|
| Compte AWS | Console + droits EC2, RDS, S3, ALB, CloudFront |
| AWS CLI v2 | `aws configure` (Access Key + région, ex. `eu-west-3`) |
| Docker | Build des JAR backend |
| Node.js 20+ | Build frontend |
| Nom de domaine (optionnel) | Pour HTTPS custom sur CloudFront |

**Coût indicatif (eu-west-3)** : EC2 t3.micro + RDS db.t3.micro + ALB ≈ 40–60 €/mois (Free Tier possible la 1ʳᵉ année).

---

## Vue d’ensemble des étapes

| # | Composant | Durée estimée |
|---|-----------|---------------|
| 1 | RDS PostgreSQL | 15 min |
| 2 | EC2 + Java + 2 microservices | 30 min |
| 3 | Application Load Balancer (ALB) | 20 min |
| 4 | S3 + site statique React | 15 min |
| 5 | CloudFront | 20 min |
| 6 | Tests finaux | 10 min |

---

# Partie 1 — RDS PostgreSQL

## Étape 1.1 : Créer l’instance RDS

1. Console AWS → **RDS** → **Create database**
2. **Engine** : PostgreSQL 16
3. **Templates** : **Free tier** (important : ce choix pré-remplit des limites compatibles)
4. **DB instance identifier** : `todo-db`
5. **Master username** : `postgres`
6. **Master password** : notez-le (ex. dans un gestionnaire de mots de passe)
7. **Instance class** : `db.t3.micro`
8. **Storage** : 20 Go gp3 (ou moins si le template impose une limite Free Tier)
9. **Connectivity** :
   - VPC : default (ou votre VPC dédié)
   - **Public access** : No (recommandé)
   - VPC security group : créer `todo-rds-sg`
10. **Additional configuration** (déplier cette section) :
    - **Initial database name** : `postgres`
    - **Backup retention period** : **`0` days** ← obligatoire sur compte Free Tier  
      *(la valeur par défaut est souvent 7 jours → erreur « backup retention period exceeds the maximum available to free tier customers »)*
    - **Enable automated backups** : peut rester coché avec rétention **0**, ou décocher si l’interface le permet
    - **Backup window** / **Maintenance window** : laisser par défaut
11. **Create database**

Attendre le statut **Available**.

### Erreur Free Tier : backup retention

Si vous voyez :

> *The specified backup retention period exceeds the maximum available to free tier customers*

**Correction** : avant de cliquer Create database, dans **Additional configuration** → **Backup retention period**, passez de `7` à **`0`** (parfois maximum **`1`** selon la région). Ne pas dépasser cette limite tant que le compte est en Free Tier.

| Paramètre | Compte Free Tier | Compte payant (dev) |
|-----------|------------------|---------------------|
| Backup retention | **0** (ou 1 max) | 1–7 jours OK |
| Instance | `db.t3.micro` | idem ou plus |

## Étape 1.2 : Security group RDS

1. **EC2** → **Security Groups** → `todo-rds-sg` → **Edit inbound rules**
2. Ajouter :

| Type | Port | Source | Description |
|------|------|--------|-------------|
| PostgreSQL | 5432 | `todo-ec2-sg` (créé à l’étape 2) | EC2 → RDS |

## Étape 1.3 : Créer les bases `authdb` et `taskdb`

> **Pourquoi ?** L’étape 1.1 ne crée que la base `postgres`. Le projet a besoin de **`authdb`** et **`taskdb`** (comme en Docker avec `db-init/init.sql`).

> **Quand ?** Si RDS est en **accès privé** (recommandé), faites cette étape **après l’étape 2.2** (EC2 lancée), depuis l’EC2 en SSH. Sinon, utilisez la méthode B (Query Editor) ou C (accès public temporaire).

### A. Récupérer l’endpoint RDS

1. **RDS** → **Databases** → cliquer sur `todo-db`
2. Copier **Endpoint** (ex. `todo-db.abc123.eu-west-3.rds.amazonaws.com`)
3. Garder le **mot de passe** master `postgres` sous la main

### B. Méthode recommandée — depuis l’EC2 (RDS privé)

**Prérequis** : EC2 `todo-backend` créée (Partie 2, étape 2.2) et règle RDS : port 5432 depuis `todo-ec2-sg`.

1. Se connecter en SSH :

```bash
ssh -i votre-cle.pem ec2-user@<IP_PUBLIQUE_EC2>
```

2. Installer le client PostgreSQL sur Amazon Linux 2023 :

```bash
sudo dnf install -y postgresql16
```

3. Exécuter le SQL (remplacer endpoint et mot de passe) :

```bash
export PGPASSWORD='VOTRE_MOT_DE_PASSE_RDS'
psql -h todo-db.xxxxx.eu-west-3.rds.amazonaws.com -U postgres -d postgres -c "CREATE DATABASE authdb;"
psql -h todo-db.xxxxx.eu-west-3.rds.amazonaws.com -U postgres -d postgres -c "CREATE DATABASE taskdb;"
unset PGPASSWORD
```

4. Vérifier :

```bash
psql -h <ENDPOINT_RDS> -U postgres -d postgres -c "\l"
```

Vous devez voir `authdb` et `taskdb` dans la liste.

**Alternative** : copier le fichier depuis votre PC puis l’exécuter :

```powershell
# Sur Windows (avant SSH)
scp -i votre-cle.pem deploy\rds-init.sql ec2-user@<IP_EC2>:/tmp/
```

```bash
# Sur EC2
export PGPASSWORD='VOTRE_MOT_DE_PASSE'
psql -h <ENDPOINT_RDS> -U postgres -d postgres -f /tmp/rds-init.sql
unset PGPASSWORD
```

### C. Méthode console — Query Editor (sans EC2)

Si disponible dans votre région :

1. **RDS** → menu gauche **Query Editor** (ou **Query Editor v2**)
2. Se connecter à `todo-db` avec utilisateur `postgres` + mot de passe
3. Coller et exécuter :

```sql
CREATE DATABASE authdb;
CREATE DATABASE taskdb;
```

> Nécessite souvent que l’instance soit **accessible** pour le Query Editor (paramètres réseau / Data API selon la version).

### D. Méthode PC local (RDS public temporaire)

Uniquement si vous avez mis **Public access = Yes** et ouvert le port 5432 à **votre IP** dans `todo-rds-sg` :

1. Installer [PostgreSQL](https://www.postgresql.org/download/windows/) ou utiliser `psql` dans Git Bash
2. À la racine du projet :

```powershell
$env:PGPASSWORD = "VOTRE_MOT_DE_PASSE"
psql -h <ENDPOINT_RDS> -U postgres -d postgres -f deploy\rds-init.sql
```

3. Remettre **Public access = No** après coup (sécurité).

### Erreurs fréquentes

| Message | Solution |
|---------|----------|
| `Connection timed out` | RDS privé : utiliser l’EC2 (méthode B), pas votre PC |
| `password authentication failed` | Vérifier le mot de passe master défini à la création |
| `database "authdb" already exists` | Déjà fait — passer à la Partie 2 |

---

# Partie 2 — EC2 (microservices)

## Étape 2.1 : Créer le security group EC2

**EC2** → **Security Groups** → **Create** → `todo-ec2-sg`

| Type | Port | Source | Description |
|------|------|--------|-------------|
| SSH | 22 | Votre IP | Administration |
| Custom TCP | 8080 | `todo-alb-sg` (étape 3) | task-service |
| Custom TCP | 8081 | `todo-alb-sg` | auth-service |

> Ne pas exposer 8080/8081 à `0.0.0.0/0` : uniquement depuis l’ALB.

## Étape 2.2 : Lancer l’instance EC2

1. **Launch instance**
2. **Name** : `todo-backend`
3. **AMI** : Amazon Linux 2023
4. **Instance type** : `t3.micro`
5. **Key pair** : créer ou sélectionner une clé SSH
6. **Security group** : `todo-ec2-sg`
7. **Launch**

## Étape 2.3 : Installer Java 21 sur EC2

```bash
ssh -i votre-cle.pem ec2-user@<IP_PUBLIQUE_EC2>

sudo dnf install -y java-21-amazon-corretto-headless
java -version
```

## Étape 2.4 : Builder et copier les JAR (depuis votre PC)

Sur Windows (PowerShell) à la racine du projet :

```powershell
.\deploy\scripts\build-jars.ps1
```

Les JAR sont dans `deploy\artifacts\`.

Copie vers EC2 :

```powershell
scp -i votre-cle.pem deploy\artifacts\*.jar ec2-user@<IP_EC2>:/tmp/
```

Sur EC2 :

```bash
sudo mkdir -p /opt/todo
sudo mv /tmp/authservice-0.0.1-SNAPSHOT.jar /opt/todo/
sudo mv /tmp/taskmanager-0.0.1-SNAPSHOT.jar /opt/todo/
sudo chown -R ec2-user:ec2-user /opt/todo
```

## Étape 2.5 : Fichiers d’environnement

Sur EC2, créer **la même** `JWT_SECRET` pour les deux services (Base64, 256 bits) :

```bash
# Générer une clé (exemple)
openssl rand -base64 32
```

```bash
sudo nano /opt/todo/env-auth.env
```

Contenu (modèle : `deploy/ec2/env-auth.service.example`) :

```properties
JWT_SECRET=<VOTRE_CLE_BASE64>
SPRING_DATASOURCE_URL=jdbc:postgresql://<ENDPOINT_RDS>:5432/authdb
SPRING_DATASOURCE_USERNAME=postgres
SPRING_DATASOURCE_PASSWORD=<MOT_DE_PASSE_RDS>
SERVER_PORT=8081
```

```bash
sudo nano /opt/todo/env-task.env
```

(même `JWT_SECRET`, URL `.../taskdb`, `SERVER_PORT=8080`)

```bash
sudo chmod 600 /opt/todo/env-*.env
```

## Étape 2.6 : Services systemd

```bash
sudo cp auth-service.service /etc/systemd/system/
sudo cp task-service.service /etc/systemd/system/
```

Fichiers fournis dans `deploy/ec2/systemd/`.

```bash
sudo systemctl daemon-reload
sudo systemctl enable auth-service task-service
sudo systemctl start auth-service task-service
sudo systemctl status auth-service task-service
```

## Étape 2.7 : Vérifier en local sur EC2

```bash
curl -s http://localhost:8081/actuator/health
curl -s http://localhost:8080/actuator/health
```

Réponse attendue : `{"status":"UP"}` (task-service peut être UP même si DB OK).

---

# Partie 3 — Application Load Balancer (ALB)

## Étape 3.1 : Security group ALB

Créer `todo-alb-sg` :

| Type | Port | Source |
|------|------|--------|
| HTTP | 80 | `0.0.0.0/0` (ou restreindre à CloudFront plus tard) |

Mettre à jour `todo-ec2-sg` : sources 8080/8081 = **`todo-alb-sg`**.

## Étape 3.2 : Créer l’ALB

1. **EC2** → **Load Balancers** → **Create** → **Application Load Balancer**
2. **Name** : `todo-alb`
3. **Scheme** : Internet-facing
4. **IP address type** : IPv4
5. **VPC** : même que EC2/RDS
6. **Security group** : `todo-alb-sg`
7. **Listeners** : HTTP **80**
8. **Create**

Notez le **DNS name** de l’ALB (ex. `todo-alb-123.eu-west-3.elb.amazonaws.com`).

## Étape 3.3 : Target group — task-service (8080)

1. **Target Groups** → **Create**
2. **Name** : `todo-tasks-tg`
3. **Target type** : Instances
4. **Protocol** : HTTP, **Port** : **8080**
5. **VPC** : votre VPC
6. **Health check path** : `/actuator/health`
7. Enregistrer l’instance `todo-backend` sur le port **8080**

## Étape 3.4 : Target group — auth-service (8081)

Répéter avec :

- **Name** : `todo-auth-tg`
- **Port** : **8081**
- **Health check** : `/actuator/health`
- Même instance EC2, port **8081**

## Étape 3.5 : Règles de routage (path-based)

**Load Balancer** `todo-alb` → onglet **Listeners** → HTTP:80 → **Manage rules**

| Priorité | Condition (path) | Action |
|----------|------------------|--------|
| 1 | `/api/tasks*` | Forward → `todo-tasks-tg` |
| 2 | `/api/auth*` | Forward → `todo-auth-tg` |
| Default | — | Fixed response 404 (ou message) |

## Étape 3.6 : Test ALB

```bash
curl -X POST http://<DNS_ALB>/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"test","email":"t@t.com","password":"password123"}'
```

---

# Partie 4 — S3 (frontend React)

## Étape 4.1 : Créer le bucket S3

1. Console AWS → **S3** → **Create bucket**
2. **Bucket name** : `todo-task-frontend-<votre-nom>-<date>`
   - Exemple : `todo-task-frontend-dupont-20260520`
   - **Doit être unique** au niveau mondial
3. **Region** : `eu-west-3` (Paris) — même région que le reste
4. **Block Public Access** : **décocher** « Block *all* public access »
5. Cocher la case de confirmation : *« I acknowledge… »*
6. **Create bucket**

> En production avancée, on utilise plutôt **CloudFront OAC** sans bucket public ; ce guide suit l’approche du schéma (bucket public + CloudFront).

## Étape 4.2 : Activer l’hébergement de site statique

1. Ouvrir le bucket → **Properties**
2. **Static website hosting** → **Edit**
3. **Enable**
4. **Index document** : `index.html`
5. **Error document** : `index.html`  
   *(obligatoire pour React : évite 403 sur refresh d’une route SPA)*
6. **Save**

## Étape 4.3 : Bucket policy (lecture publique)

**Permissions** → **Bucket policy** → coller (adapter le nom du bucket) :

Fichier modèle : `deploy/s3-bucket-policy.json`

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::todo-task-frontend-VOTRE-NOM/*"
    }
  ]
}
```

## Étape 4.4 : Build et upload du frontend

Le code utilise des URLs **relatives** (`/api/auth`, `/api/tasks`) pour passer par CloudFront.

Sur votre PC :

```powershell
cd frontend
npm ci
npm run build
```

Déploiement S3 (script fourni) :

```powershell
.\deploy\scripts\deploy-frontend-s3.ps1 -BucketName "todo-task-frontend-votrenom-20260520"
```

Ou manuellement :

```bash
aws s3 sync frontend/dist s3://todo-task-frontend-votrenom-20260520/ --delete
```

## Étape 4.5 : Vérifier le site S3

**Properties** → **Static website hosting** → ouvrir l’URL du site web.  
Vous devez voir l’interface React (les appels API échoueront tant que CloudFront n’est pas configuré).

---

# Partie 5 — CloudFront

## Étape 5.1 : Créer la distribution

1. **CloudFront** → **Create distribution**
2. **Origin 1 — S3 (frontend)**
   - **Origin domain** : sélectionner le bucket (format REST, pas website endpoint si vous utilisez OAC ; pour bucket public, l’endpoint S3 REST convient)
   - **Origin access** : selon votre choix (Legacy public ou OAC recommandé AWS)
3. **Origin 2 — ALB (API)**
   - **Origin domain** : DNS de l’ALB (`todo-alb-xxx.elb.amazonaws.com`)
   - **Protocol** : HTTP only (ALB en 80) ou HTTPS si vous ajoutez un certificat sur l’ALB
   - **HTTP port** : 80

## Étape 5.2 : Comportements (behaviors)

| Path pattern | Origin | Notes |
|--------------|--------|-------|
| `/api/*` | ALB | API backend |
| Default `*` | S3 | Fichiers React |

Ordre : la règle **`/api/*`** doit être **avant** la règle par défaut (priorité plus haute).

## Étape 5.3 : Paramètres importants

- **Viewer protocol policy** : Redirect HTTP to HTTPS
- **Allowed HTTP methods** (behavior `/api/*`) : GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE
- **Cache policy** pour `/api/*` : **CachingDisabled** (Managed-CachingDisabled)
- **Default root object** : `index.html`
- **Custom error responses** (optionnel mais utile pour SPA) :
  - HTTP 403 → `/index.html` → 200
  - HTTP 404 → `/index.html` → 200

## Étape 5.4 : Attendre le déploiement

Statut **Enabled** (15–20 min). URL finale :

```
https://dxxxxxxxx.cloudfront.net
```

## Étape 5.5 : Test complet

1. Ouvrir `https://<id>.cloudfront.net`
2. Créer un compte (register)
3. Se connecter, créer une tâche

Les requêtes partent vers :

- `https://<cloudfront>/api/auth/...`
- `https://<cloudfront>/api/tasks/...`

---

# Partie 6 — Checklist finale

- [ ] RDS : bases `authdb` et `taskdb` créées
- [ ] EC2 : `auth-service` et `task-service` **active (running)**
- [ ] ALB : target groups **healthy**
- [ ] S3 : fichiers `index.html` + `assets/` présents
- [ ] CloudFront : behavior `/api/*` → ALB, default → S3
- [ ] **Même `JWT_SECRET`** sur auth-service et task-service
- [ ] Frontend build avec `.env.production` (`VITE_API_BASE_URL` vide)

---

# Développement local (rappel)

```powershell
docker compose up -d
# ou
cd frontend && npm run dev   # proxy Vite → :8080 / :8081
```

---

# Dépannage

| Symptôme | Cause probable | Action |
|----------|----------------|--------|
| RDS Create failed (backup retention) | Rétention > limite Free Tier | Mettre **Backup retention = 0** |
| 502 sur `/api/*` | EC2 ou TG unhealthy | `systemctl status`, health `/actuator/health` |
| CORS / Network Error | Mauvaise URL API | Vérifier build prod sans `localhost` |
| 403 sur refresh SPA | Error doc S3/CF manquant | Error document = `index.html` |
| Token invalide côté tasks | JWT_SECRET différent | Aligner env-auth et env-task |
| ALB 404 sur API | Règles path incorrectes | `/api/tasks*` et `/api/auth*` |

---

# Fichiers utiles du repo

```
deploy/
  s3-bucket-policy.json
  rds-init.sql
  ec2/systemd/*.service
  ec2/env-*.service.example
  scripts/build-jars.ps1
  scripts/deploy-frontend-s3.ps1
frontend/
  src/config/api.js          # URLs API relatives
  .env.production
docs/
  AWS-DEPLOYMENT.md          # ce guide
```

---

# Améliorations optionnelles

- **HTTPS sur ALB** : certificat ACM + listener 443
- **Domaine custom** : Route 53 + ACM sur CloudFront
- **Secrets** : AWS Secrets Manager pour RDS / JWT
- **CI/CD** : GitHub Actions → build → S3 sync + SSM deploy EC2
- **Pas de bucket public** : CloudFront OAC + bucket privé (recommandé AWS 2024+)
