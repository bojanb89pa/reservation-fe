# FE brief — #459 provera vlasnik/admin na mutacijama biznisa (resource-service)

## Šta se promenilo

Mutacije nad biznisom i njegovim delovima sada mogu da vrate **403** sa kodom `BUSINESS_OWNER_REQUIRED` ako pozivalac nije OWNER tog biznisa ni ADMIN. Putanje, request i response telo se NE menjaju.

Mutacije nad `/business-categories` (POST, PUT, DELETE, PUT translations, PATCH appearance) sada traže ADMIN; ostali dobijaju 403.

## Endpointi koji mogu da vrate 403

- `POST /businesses/{businessId}/resources`
- `POST /resources/{resourceId}/availability-rules`, `DELETE /resources/{resourceId}/availability-rules/{ruleId}`
- `POST /businesses/{businessId}/locations`
- `POST /businesses/{businessId}/locations/{locationId}/resources`, `DELETE .../resources/{resourceId}`
- `POST /businesses/{businessId}/locations/{locationId}/services`, `DELETE .../services/{serviceId}`
- `PUT /businesses/{businessId}/locations/{locationId}/place`
- `POST /businesses/{businessId}/locations/{locationId}/confirm`
- `POST /businesses/{businessId}/services`, `PUT|DELETE /businesses/{businessId}/services/{serviceId}`
- `PUT /businesses/{id}/category`
- `PUT|DELETE /businesses/{id}/image`
- `DELETE /businesses/{businessId}/employees/{userId}`
- `DELETE /businesses/{businessId}/owners/{userId}`
- ADMIN only: `POST|PUT|DELETE /business-categories[/{id}]`, `PUT /business-categories/{id}/translations/{locale}`, `PATCH /business-categories/{id}/appearance`

Napomena: Update/Delete usluge i operacije nad lokacijom određuju biznis iz entiteta, ne iz `businessId` u putanji; zamenjen `businessId` u putanji ne daje prava (403).

## TypeScript

```ts
// Telo greške (postojeći oblik)
interface ErrorResponse {
  message: string;
  code?: string; // "BUSINESS_OWNER_REQUIRED" za 403 iz ovog tiketa
}
```

## Greške

- 403 `BUSINESS_OWNER_REQUIRED` — pozivalac nije vlasnik biznisa ni admin (EMPLOYEE takođe nema pravo)
- 403 (kategorije) — pozivalac nije admin

## Predlog za FE

- Feature: `sakrij-mutacije-biznisa-od-zaposlenih`
- FE ne sme da nudi ove akcije EMPLOYEE-ju ni korisniku koji nije vlasnik biznisa; ako se negde nude, to ide u poseban FE tiket.
- Obraditi 403 prijatnom porukom umesto generičke greške.
- Predlog komande: `./scripts/implement-feature.sh <fe-repo> sakrij-mutacije-biznisa-od-zaposlenih`
