# Backend Coverage Report

Generated: 2026-12-11 01:57 IST, from real local runs against PostgreSQL 16
(test database `event_booking_test`). Nothing here is estimated;
both tables are pasted Jest output from the Phase 7 refresh.

## Unit coverage — `cd backend && npm run test:cov`

Thresholds (enforced in `backend/package.json`): services ≥90%
statements/functions/lines and ≥80% branches; rules ≥95%/90%.
The run passed all thresholds (exit 0).

```
--------------------------------|---------|----------|---------|---------|-----------------------------
File                            | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s           
--------------------------------|---------|----------|---------|---------|-----------------------------
All files                       |   79.79 |    51.83 |   58.73 |   79.31 |                             
 src                            |   36.84 |      100 |       0 |   29.41 |                             
  app.setup.ts                  |       0 |      100 |       0 |       0 | 2-51                        
  health.controller.ts          |    87.5 |      100 |       0 |   83.33 | 14                          
 src/auth                       |   78.89 |        0 |   58.82 |   77.41 |                             
  auth.controller.ts            |   88.23 |      100 |   33.33 |   86.66 | 52,73                       
  auth.dto.ts                   |     100 |      100 |     100 |     100 |                             
  auth.schemas.ts               |     100 |      100 |     100 |     100 |                             
  auth.service.ts               |     100 |      100 |     100 |     100 |                             
  decorators.ts                 |   83.33 |      100 |   66.66 |      75 | 21-22                       
  jwt-auth.guard.ts             |   56.25 |        0 |   33.33 |   53.84 | 22-34                       
  jwt.strategy.ts               |   71.42 |        0 |      50 |   66.66 | 34-38                       
  roles.guard.ts                |   46.66 |        0 |      50 |   41.66 | 22-34                       
 src/bookings                   |   78.52 |    77.08 |      50 |   78.67 |                             
  booking.rules.ts              |     100 |      100 |     100 |     100 |                             
  bookings.controller.ts        |   70.27 |      100 |   28.57 |   66.66 | 61-67,84-85,103-106,125-127 
  bookings.dto.ts               |     100 |      100 |     100 |     100 |                             
  bookings.schemas.ts           |     100 |      100 |     100 |     100 |                             
  bookings.service.ts           |   97.43 |    93.75 |     100 |     100 | 97                          
  prisma-bookings.repository.ts |   31.03 |        0 |    12.5 |      28 | 10,35-101                   
 src/common                     |   92.52 |    69.04 |    82.5 |   92.59 |                             
  clock.ts                      |     100 |      100 |     100 |     100 |                             
  domain-exceptions.ts          |     100 |      100 |     100 |     100 |                             
  domain-types.ts               |     100 |      100 |     100 |     100 |                             
  env.ts                        |   72.72 |       75 |      50 |   72.72 | 27-30                       
  error.dto.ts                  |     100 |      100 |     100 |     100 |                             
  http-exception.filter.ts      |    86.2 |       75 |     100 |      88 | 25-30                       
  http-mappers.ts               |    62.5 |        0 |      25 |    62.5 | 19,42,55                    
  id-generator.ts               |   83.33 |      100 |       0 |      75 | 16                          
  prisma.service.ts             |     100 |      100 |     100 |     100 |                             
  tokens.ts                     |     100 |      100 |     100 |     100 |                             
  uuid.ts                       |   66.66 |      100 |       0 |   66.66 | 11                          
  validation.ts                 |     100 |       75 |     100 |     100 | 13                          
  zod-validation.pipe.ts        |    87.5 |        0 |      50 |   83.33 | 16                          
 src/events                     |   74.55 |    38.46 |   42.42 |   74.05 |                             
  events.controller.ts          |   73.07 |      100 |   16.66 |   70.83 | 66,85-86,141-152,173,190    
  events.dto.ts                 |     100 |      100 |     100 |     100 |                             
  events.schemas.ts             |   77.77 |        0 |       0 |   77.77 | 59-66                       
  events.service.ts             |     100 |    92.59 |     100 |     100 | 175,215                     
  prisma-events.repository.ts   |   26.08 |        0 |    7.69 |    23.8 | 34-64,76-202                
 src/users                      |   75.47 |       40 |   55.55 |      75 |                             
  prisma-users.repository.ts    |   43.47 |        0 |      20 |      40 | 10,26-57                    
  users.service.ts              |     100 |      100 |     100 |     100 |                             
--------------------------------|---------|----------|---------|---------|-----------------------------
Test Suites: 10 passed, 10 total
Tests:       126 passed, 126 total
```

Per-area reading (unit run): services 97.43–100% statements
(auth 100, bookings 97.43, events 100, users 100) and rules
100% — the ≥90% service target is met where it is defined.
Controllers, guards, Prisma repositories and `app.setup.ts`
drag the unit-run total down because they are exercised by the
e2e suite, not by unit specs (see below).

## E2E coverage — `cd backend && npm run test:e2e:cov`

```
--------------------------------|---------|----------|---------|---------|-------------------
File                            | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
--------------------------------|---------|----------|---------|---------|-------------------
All files                       |   95.24 |    83.76 |   93.65 |   96.09 |                   
 src                            |     100 |      100 |     100 |     100 |                   
  app.setup.ts                  |     100 |      100 |     100 |     100 |                   
  health.controller.ts          |     100 |      100 |     100 |     100 |                   
 src/auth                       |   99.08 |    93.75 |     100 |   98.92 |                   
  auth.controller.ts            |     100 |      100 |     100 |     100 |                   
  auth.dto.ts                   |     100 |      100 |     100 |     100 |                   
  auth.schemas.ts               |     100 |      100 |     100 |     100 |                   
  auth.service.ts               |     100 |      100 |     100 |     100 |                   
  decorators.ts                 |     100 |      100 |     100 |     100 |                   
  jwt-auth.guard.ts             |     100 |      100 |     100 |     100 |                   
  jwt.strategy.ts               |   92.85 |       50 |     100 |   91.66 | 36                
  roles.guard.ts                |     100 |      100 |     100 |     100 |                   
 src/bookings                   |   96.64 |     87.5 |   95.83 |   97.79 |                   
  booking.rules.ts              |      85 |    81.81 |      80 |      85 | 47,50,71          
  bookings.controller.ts        |     100 |      100 |     100 |     100 |                   
  bookings.dto.ts               |     100 |      100 |     100 |     100 |                   
  bookings.schemas.ts           |     100 |      100 |     100 |     100 |                   
  bookings.service.ts           |   97.43 |    93.75 |     100 |     100 | 97                
  prisma-bookings.repository.ts |   96.55 |       90 |     100 |     100 | 64                
 src/common                     |   94.25 |    76.19 |      90 |   95.06 |                   
  clock.ts                      |   66.66 |      100 |      25 |   57.14 | 25-34             
  domain-exceptions.ts          |     100 |      100 |     100 |     100 |                   
  domain-types.ts               |     100 |      100 |     100 |     100 |                   
  env.ts                        |   72.72 |       75 |      50 |   72.72 | 27-30             
  error.dto.ts                  |     100 |      100 |     100 |     100 |                   
  http-exception.filter.ts      |    86.2 |       70 |     100 |      92 | 92-96             
  http-mappers.ts               |     100 |       75 |     100 |     100 | 64                
  id-generator.ts               |     100 |      100 |     100 |     100 |                   
  prisma.service.ts             |     100 |      100 |     100 |     100 |                   
  tokens.ts                     |     100 |      100 |     100 |     100 |                   
  uuid.ts                       |     100 |      100 |     100 |     100 |                   
  validation.ts                 |     100 |       75 |     100 |     100 | 13                
  zod-validation.pipe.ts        |     100 |       50 |     100 |     100 | 16                
 src/events                     |   91.71 |    83.07 |    90.9 |   93.03 |                   
  events.controller.ts          |     100 |      100 |     100 |     100 |                   
  events.dto.ts                 |     100 |      100 |     100 |     100 |                   
  events.schemas.ts             |     100 |      100 |     100 |     100 |                   
  events.service.ts             |   91.07 |    81.48 |   83.33 |   94.11 | 149-151           
  prisma-events.repository.ts   |   80.43 |    81.25 |    92.3 |   80.95 | 85,96-101,119-122 
 src/users                      |   96.22 |       85 |     100 |   97.91 |                   
  prisma-users.repository.ts    |    91.3 |       75 |     100 |      95 | 45                
  users.service.ts              |     100 |      100 |     100 |     100 |                   
--------------------------------|---------|----------|---------|---------|-------------------
Test Suites: 10 passed, 10 total
Tests:       73 passed, 73 total
```

E2E totals: 95.24% statements, 83.76% branches, 93.65%
functions, 96.09% lines across the whole backend, including
the real-PostgreSQL concurrency suite (parallel bookings never
oversell: seats never go negative and total booked tickets
never exceed the initial seat count).
