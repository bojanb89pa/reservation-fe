# FE brief — jezik korisnika (tiket #476, epic 167)

## Endpointi (auth-service, prefiks `/auth`)

| Metoda | Putanja | Izmena |
|---|---|---|
| GET | `/auth/users/me`-ekvivalent (`UserResponse` svuda) | odgovor sadrži `language` |
| PATCH | `/auth/users/me` | telo prima opciono `language` |
| POST | `/auth/users/register` | telo prima opciono `language`; opcioni header `Accept-Language` |
| POST | `/auth/users/admin` | telo prima opciono `language` |
| POST | `/auth/admin/users` (admin kreiranje korisnika) | telo prima opciono `language` |

Redosled rezolucije pri registraciji: `language` iz tela → `Accept-Language` (po `q`) → `en`.
Admin kreiranje bez `language` ostavlja nalog bez jezika (`null`).

## TypeScript

```ts
interface UserResponse {
  id: string | null; email: string; firstName: string; lastName: string;
  roles: string[]; enabled: boolean | null; status: string;
  profilePictureUrl: string | null;
  language: string | null; // BCP 47, npr. "sr", "en"; null = nije postavljen
}
interface UpdateOwnProfileRequest { firstName: string; lastName: string; language?: string | null } // izostavljen/null = ne menja se
interface RegisterUserRequest { email: string; password: string; firstName: string; lastName: string; language?: string | null }
interface AdminCreateUserRequest { email: string; password: string; firstName: string; lastName: string; roles: string[]; language?: string | null }
```

## Greške
- 400 `{ "message": "...", "code": "error.user.language_unsupported" }` — nepodržan jezik (PATCH, registracija, admin kreiranje).
- Postojeće: `error.user.password_too_short` / `error.user.password_too_long` (400).

## FE zadaci
- Prekidač jezika (`Header.tsx`) za ulogovanog korisnika: `PATCH /users/me` + `localStorage`; izbor jezika na stranici profila.
- Posle prijave jezik iz profila je jezik UI-ja; ako je `null`, FE jednom upiše trenutni jezik UI-ja.
- Registracija: padajuće polje „Jezik“ (Srpski / English), šalje `language`; podrazumevano prvi podržani iz `navigator.languages` (osnovni kod: `sr-Latn-RS`→`sr`, `en-GB`→`en`), inače `en`; ako je jezik već izabran prekidačem, taj. Promena polja odmah menja jezik forme.
- Admin forma za kreiranje korisnika: izbor jezika (podrazumevano trenutni).
- FE test: `sr-RS`→`sr`, `de-DE`→`en`, `en-US`→`en`.
- E2E: registracija sa izabranim jezikom čuva jezik, aktivacioni mejl stiže na tom jeziku; promena jezika važi posle nove prijave na drugom uređaju.

## Predlog
Naziv feature-a: `user-language`. Komanda: `./scripts/implement-feature.sh frontend user-language`
