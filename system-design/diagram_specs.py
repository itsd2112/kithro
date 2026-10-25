"""Editable diagram definitions. Coordinates use points from the top left."""

def box(id, x, y, w, h, label, accent=False):
    return dict(id=id,x=x,y=y,w=w,h=h,label=label,accent=accent)

def edge(a,b,label='',points=None,label_pos=None,dashed=False):
    return dict(a=a,b=b,label=label,points=points,label_pos=label_pos,dashed=dashed)

DIAGRAMS = [
 dict(id='01-context',title='Figure 1 System context and trust boundaries',height=295,
      boxes=[box('browser',175,0,150,52,'User browser\nReact application',True),box('cdn',0,115,145,58,'Cloudflare Pages\nPublic static assets'),box('api',175,115,150,58,'NestJS API\nSessions and permissions',True),box('google',355,238,145,52,'Google OIDC\nIdentity provider'),box('db',175,238,150,52,'Neon PostgreSQL\nDurable private state')],
      edges=[edge('browser:S','cdn:N','Assets',[[250,52],[250,85],[72,85],[72,115]],[72,76]),edge('browser:S','api:N','HTTPS API + socket',label_pos=[250,102]),edge('browser:E','google:N','Login redirect',[[325,26],[427,26],[427,238]],[427,130]),edge('api:E','google:W','Code exchange',[[325,144],[340,144],[340,264],[355,264]],[340,190]),edge('api:S','db:N','TLS SQL',label_pos=[250,215])],
      mermaid='''flowchart TB
  B["User browser · React"] -->|Public assets| C["Cloudflare Pages"]
  B -->|HTTPS API and Socket.IO| A["NestJS API · permission boundary"]
  B -->|Login redirect| G["Google OIDC"]
  A -->|Code exchange| G
  A -->|TLS SQL| D[("Neon PostgreSQL")]
'''),
 dict(id='02-modules',title='Figure 2 One application with explicit module ownership',height=305,
      regions=[dict(x=0,y=72,w=500,h=155,label='DOMAIN SERVICES   one process')],
      boxes=[box('http',0,0,240,44,'HTTP controllers\nValidation and session guards'),box('socket',260,0,240,44,'Socket.IO gateway\nAdmission and invalidations'),box('auth',10,94,150,48,'Auth and Accounts\nIdentity and sessions'),box('groups',175,94,150,48,'Discovery and Groups\nLocality and membership'),box('pairs',340,94,150,48,'Connections\nRequests and blocks'),box('msg',10,167,150,48,'Messaging\nHistory and idempotency',True),box('plans',175,167,150,48,'Plans\nActivities and RSVPs'),box('mod',340,167,150,48,'Moderation\nReports and staff audit'),box('repo',85,260,330,42,'Repositories and Drizzle transactions\nPostgreSQL is the durable state boundary')],
      edges=[edge('http:S','groups:N','',[[120,44],[120,62],[250,62],[250,94]]),edge('socket:S','pairs:N','',[[380,44],[380,62],[415,62],[415,94]]),edge('msg:S','repo:N','',[[85,215],[85,243],[250,243],[250,260]]),edge('plans:S','repo:N'),edge('mod:S','repo:N','',[[415,215],[415,243],[250,243],[250,260]])],
      mermaid='''flowchart TB
  HTTP["HTTP controllers and guards"] --> D
  WS["Socket.IO gateway"] --> D
  subgraph D["Domain services in one NestJS process"]
    A["Auth and Accounts"]
    G["Discovery and Groups"]
    C["Connections"]
    M["Messaging"]
    P["Plans"]
    R["Moderation"]
  end
  D --> DB["Repositories · Drizzle transactions · PostgreSQL"]
'''),
 dict(id='03-auth',title='Figure 3 Google identity becomes a Aaspaas session',kind='sequence',
      actors=['Browser','NestJS','Google','PostgreSQL'],
      events=[(0,1,'Start login'),(1,3,'Save one-use login state'),(1,0,'Redirect with state and nonce'),(0,2,'Sign in and consent'),(2,1,'Callback via browser'),(1,2,'Exchange code and verify ID'),(1,3,'Map identity and save session'),(1,0,'Set session cookie; redirect')],
      mermaid='''sequenceDiagram
  participant B as Browser
  participant A as NestJS
  participant G as Google
  participant D as PostgreSQL
  B->>A: Start login
  A->>D: Store one-use state and login transaction
  A-->>B: Redirect with state and nonce
  B->>G: Sign in and consent
  G-->>A: Callback through browser
  A->>G: Exchange code and validate ID token
  A->>D: Map issuer and subject, save session hash
  A-->>B: Set HttpOnly session cookie and redirect
'''),
 dict(id='04-identity-er',title='Figure 4 Identity sessions and locality relationships',height=294,
      boxes=[box('accounts',175,0,150,70,'ACCOUNTS\nid PK\nstatus and eligibility',True),box('identities',0,125,150,76,'AUTH IDENTITIES\naccount_id FK\nissuer and subject UNIQUE'),box('sessions',175,125,150,76,'SESSIONS\naccount_id FK\ntoken hash and expiry'),box('profiles',350,125,150,76,'PROFILES\naccount_id PK FK\nlocality_id FK'),box('localities',350,240,150,54,'LOCALITIES\nid PK · parent_id FK\nNames and aliases')],
      edges=[edge('accounts:S','identities:N','1 : many',[[250,70],[250,96],[75,96],[75,125]],[75,88]),edge('accounts:S','sessions:N','1 : many',label_pos=[291,107]),edge('accounts:E','profiles:N','1 : zero or one',[[325,35],[425,35],[425,125]],[419,86]),edge('localities:N','profiles:S','1 : many',label_pos=[464,226])],
      mermaid='''erDiagram
  ACCOUNTS ||--o{ AUTH_IDENTITIES : has
  ACCOUNTS ||--o{ SESSIONS : owns
  ACCOUNTS ||--o| PROFILES : has
  LOCALITIES ||--o{ PROFILES : selected_by
  LOCALITIES o|--o{ LOCALITIES : parent_of
  ACCOUNTS { uuid id PK }
  AUTH_IDENTITIES { uuid account_id FK }
  SESSIONS { uuid account_id FK }
  PROFILES { uuid account_id PK,FK }
  LOCALITIES { uuid id PK }
'''),
 dict(id='05-community-er',title='Figure 5 Reusable groups conversations and plans',height=310,
      boxes=[box('groups',175,0,150,65,'GROUPS\nid PK · owner_id FK\nPurpose and interest',True),box('members',0,120,150,75,'MEMBERSHIPS\ngroup_id and account_id\nUNIQUE pair · role · state'),box('conv',175,120,150,75,'CONVERSATIONS\ngroup_id OR pair_id\nUnique owner · next_seq',True),box('plans',350,120,150,75,'PLANS\ngroup_id FK\nUTC start and venue'),box('messages',175,245,150,65,'MESSAGES\nconversation_id FK\nseq and client message ID'),box('rsvp',350,245,150,65,'PLAN RSVPS\nplan_id and account_id\nUNIQUE pair')],
      edges=[edge('groups:S','members:N','1 : many',[[250,65],[250,92],[75,92],[75,120]],[75,84]),edge('groups:S','conv:N','1 : zero or one',label_pos=[292,102]),edge('groups:E','plans:N','1 : many',[[325,32],[425,32],[425,120]],[465,87]),edge('conv:S','messages:N','1 : many',label_pos=[292,222]),edge('plans:S','rsvp:N','1 : many',label_pos=[464,222])],
      mermaid='''erDiagram
  GROUPS ||--o{ MEMBERSHIPS : has
  GROUPS ||--o| CONVERSATIONS : owns
  GROUPS ||--o{ PLANS : offers
  CONVERSATIONS ||--o{ MESSAGES : contains
  PLANS ||--o{ PLAN_RSVPS : receives
  USER_PAIRS ||--o| CONVERSATIONS : owns_direct
  USER_PAIRS ||--o{ BLOCKS : has
  GROUPS { uuid id PK }
  CONVERSATIONS { uuid group_id FK }
  MESSAGES { bigint seq }
'''),
 dict(id='06-connection-state',title='Figure 6 Connection states with independent directed blocks',height=260,
      boxes=[box('none',0,20,110,48,'NONE'),box('pending',185,20,125,48,'PENDING',True),box('accepted',385,20,115,48,'ACCEPTED',True),box('declined',185,145,125,48,'DECLINED'),box('removed',385,145,115,48,'REMOVED'),box('block',0,225,500,35,'Either directed block denies private contact regardless of request state')],
      edges=[edge('none:E','pending:W','Request',label_pos=[147,30]),edge('pending:E','accepted:W','Recipient accepts',label_pos=[347,30]),edge('pending:S','declined:N','Recipient declines',label_pos=[306,111]),edge('accepted:S','removed:N','Remove connection',label_pos=[445,111]),edge('pending:N','none:N','Requester cancels',[[247,20],[247,2],[55,2],[55,20]],[148,11]),edge('declined:W','pending:W','Retry after cooldown',[[185,169],[150,169],[150,44],[185,44]],[81,118],True)],
      mermaid='''stateDiagram-v2
  [*] --> None
  None --> Pending: Request
  Pending --> None: Requester cancels
  Pending --> Accepted: Recipient accepts
  Pending --> Declined: Recipient declines
  Declined --> Pending: Retry after cooldown
  Accepted --> Removed: Remove connection
  Removed --> Pending: Fresh request
  note right of Accepted
    Directed blocks are independent.
    Either block denies private contact.
    Unblock never restores acceptance.
  end note
'''),
 dict(id='07-message-send',title='Figure 7 Persist once then publish a change hint',kind='sequence',
      actors=['Sender','NestJS','PostgreSQL','Recipient'],
      events=[(0,1,'POST text and client ID'),(1,2,'TX check; allocate; insert; commit'),(2,1,'Stored message ID and seq'),(1,0,'201 persisted result'),(1,3,'Changed hint; no text'),(3,1,'GET history after cursor'),(1,2,'Read with current permissions'),(2,1,'Authorized message rows'),(1,3,'Message bodies and cursor')],
      mermaid='''sequenceDiagram
  participant S as Sender
  participant A as NestJS
  participant D as PostgreSQL
  participant R as Recipient
  S->>A: POST body and clientMessageId
  A->>D: TX authorize, deduplicate, allocate seq, insert, commit
  D-->>A: Stored id and seq
  A-->>S: 201 persisted result
  A-->>R: conversation.changed with ID and seq only
  R->>A: GET history after confirmed cursor
  A->>D: Recheck read permission and fetch rows
  D-->>A: Authorized message rows
  A-->>R: Bodies and continuation cursor
'''),
 dict(id='08-reconnect',title='Figure 8 Reconciliation closes missed notification gaps',height=200,
      boxes=[box('start',0,0,140,55,'Reconnect or focus\nKeep confirmed cursor'),box('session',180,0,140,55,'Revalidate session\nand permissions',True),box('sub',360,0,140,55,'Subscribe\nAuthorized conversation'),box('history',360,130,140,60,'Fetch missing history\nseq after cursor'),box('merge',180,130,140,60,'Merge and deduplicate\nProcess each server page'),box('ready',0,130,140,60,'Advance cursor\nContinue live use',True)],
      edges=[edge('start:E','session:W'),edge('session:E','sub:W'),edge('sub:S','history:N'),edge('history:W','merge:E'),edge('merge:W','ready:E')],
      mermaid='''flowchart LR
  A["Reconnect or focus"] --> B["Revalidate session and permissions"]
  B -->|Allowed| C["Subscribe to authorized conversation"]
  B -->|401 or 403| X["Stop and recover login or eligibility"]
  C --> D["Fetch after confirmed cursor"]
  D --> E["Merge by stable ID and sequence"]
  E --> F["Advance server continuation cursor"]
  F -->|More pages or hints| D
  F -->|Caught up| G["Continue live use"]
'''),
 dict(id='09-deployment',title='Figure 9 Separate static delivery from the API and database',height=310,
      regions=[dict(x=135,y=103,w=365,h=140,label='SMALL VPS   Docker Compose')],
      boxes=[box('cdn',0,0,145,55,'Cloudflare Pages\nReact static build'),box('browser',175,0,150,55,'Browser\napp.example.com'),box('ci',355,0,145,55,'CI and registry\nTests and image build'),box('db',0,130,110,66,'Neon PostgreSQL\nTLS pooled runtime\nDirect admin path'),box('proxy',155,145,135,60,'Caddy\napi.example.com\nHTTPS and proxy'),box('api',340,145,140,60,'NestJS container\nOne API process\nInternal port only',True),box('backup',0,260,145,50,'Separate backup storage\nEncrypted daily dump')],
      edges=[edge('browser:W','cdn:E'),edge('browser:S','proxy:N','API and socket',label_pos=[249,91]),edge('ci:S','api:N','Deploy image',label_pos=[452,107]),edge('proxy:E','api:W'),edge('api:S','db:S','TLS SQL',[[410,205],[410,231],[55,231],[55,196]],[235,224]),edge('db:S','backup:N','Daily export',label_pos=[94,237])],
      mermaid='''flowchart TB
  B["Browser · app.example.com"] --> C["Cloudflare Pages · React build"]
  B -->|API and Socket.IO| P
  CI["CI · test and build image"] -->|Deploy pinned image| A
  subgraph V["Small VPS · Docker Compose"]
    P["Caddy · api.example.com · HTTPS"] --> A["NestJS · one process · private port"]
  end
  A -->|TLS pooled SQL| D[("Neon PostgreSQL")]
  D -->|Direct encrypted daily export| K["Separate backup storage"]
'''),
 dict(id='10-growth',title='Figure 10 Grow in response to measured pressure',height=230,
      boxes=[box('beta',60,0,380,48,'BETA\nOne API instance and free database within quotas',True),box('larger',60,90,380,48,'MEASURED GROWTH\nLarger VM or paid database before new services'),box('multi',60,180,380,48,'MULTIPLE INSTANCES WHEN NEEDED\nShared fan-out and rate limits with tested consistency')],
      edges=[edge('beta:S','larger:N','Memory, quota or latency pressure',label_pos=[250,73]),edge('larger:S','multi:N','A single instance is no longer sufficient',label_pos=[250,163])],
      mermaid='''flowchart TB
  A["Beta · one API and free DB within quotas"] -->|Measured memory, latency or quota pressure| B["Larger VM or paid database"]
  B -->|Single instance no longer sufficient| C["Multiple APIs with shared fan-out and rate limits"]
  C --> D["Separate jobs or search only for measured workloads"]
''')
]
