# FE brief: notificationEmail na resursu (#450, epic #446)

JSON ime polja je camelCase `notificationEmail` (konvencija postojećih DTO-a, nema snake_case-a).

## Endpointi (resource-service, svi zahtevaju prijavljenog korisnika)

### POST /businesses/{businessId}/resources
Request:
```json
{ "type": "EMPLOYEE", "name": "Marko", "notificationEmail": "marko@example.com" }
```
`notificationEmail` je opciono. Server trimuje i spušta domen u mala slova. Response 200: `ManagementResourceResponse`.

### PUT /resources/{id}  (novo)
Puna zamena `name` + `notificationEmail`. Odsutno, `null` ili prazno briše adresu.
```json
{ "name": "Marko", "notificationEmail": null }
```
Response 200: `ManagementResourceResponse`. 404 ako resurs ne postoji.

### Javne rute (promena oblika)
`GET /businesses/{id}/resources`, `GET /resources/{id}` i `resource` u odgovoru lokacijskih resursa sada vraćaju
`ResourceResponse` BEZ `notificationEmail`. Admin UI mora da čita email samo iz odgovora create/update rute.
Napomena: ne postoji management ruta za čitanje jednog resursa sa emailom; da bi forma za izmenu bila popunjena
potrebna je dodatna ruta (nije u ovom tiketu).

## TypeScript
```ts
interface CreateResourceRequest { type: 'EMPLOYEE' | string; name: string; notificationEmail?: string | null }
interface UpdateResourceRequest { name: string; notificationEmail?: string | null }
interface ResourceResponse { id: string; businessId: string; type: string; name: string }
interface ManagementResourceResponse extends ResourceResponse { notificationEmail: string | null }
```

## Greške
- 400 `{ "message", "code": "error.resource.notification_email_invalid" }`: neispravan email (ili duži od 320 znakova).
- 400 bez koda: prazan `name` ili nedostaje `type` (Bean Validation).

## Predlog za FE
Feature: `resource-notification-email`. Dodati opciono polje "Email za obaveštenja" u formu za kreiranje/izmenu
resursa, prikazati grešku po kodu `error.resource.notification_email_invalid`.
