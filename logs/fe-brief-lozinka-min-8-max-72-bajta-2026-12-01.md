# FE brief — pravilo za lozinku: min 8 znakova, max 72 UTF-8 bajta (tiket #420, epic #417)

## Pravilo
- Minimum 8 **znakova** (code points), maksimum 72 **UTF-8 bajta** (npr. ćirilica = 2 bajta, emoji = 4 bajta po znaku, pa broj znakova može biti manji od 72 a lozinka i dalje preduga).
- Primenjuje se samo pri postavljanju lozinke (registracija, admin kreiranje, admin reset). Login se ne menja; postojeće kratke lozinke i dalje rade.

## Endpointi (auth-service, prefiks `/auth`)
| Metoda | Putanja | Body | Uspeh |
|---|---|---|---|
| POST | `/auth/users/register` | `RegisterUserRequest` | 200 `UserResponse` |
| POST | `/auth/users/admin` | `RegisterUserRequest` | 200 `UserResponse` |
| POST | `/auth/admin/users` | `AdminCreateUserRequest` | 200 `UserResponse` |
| POST | `/auth/admin/users/{id}/reset-password` | `ResetUserPasswordRequest` | kao do sada |

(Proveri tačnu putanju admin kontrolera u Swagger-u; `AdminUserController`.)

## TypeScript
```ts
interface RegisterUserRequest {
  email: string;
  password: string; // >= 8 znakova, <= 72 UTF-8 bajta
  firstName: string;
  lastName: string;
}

interface AdminCreateUserRequest extends RegisterUserRequest {
  roles: Role[];
}

interface ResetUserPasswordRequest {
  newPassword: string; // >= 8 znakova, <= 72 UTF-8 bajta
}

interface ApiError {
  message: string;
  code?: string; // prisutan za greške lozinke
}
```

## Greške (HTTP 400, telo `{ "message": "...", "code": "..." }`)
| `code` | Značenje |
|---|---|
| `error.user.password_too_short` | Lozinka kraća od 8 znakova |
| `error.user.password_too_long` | Lozinka duža od 72 UTF-8 bajta |

Ostale greške (prazno polje i sl.) i dalje vraćaju 400 bez `code` polja; 409 za postojeći email.

## FE implementacija
- Klijentska provera: `[...pw].length >= 8` i `new TextEncoder().encode(pw).length <= 72`.
- Mapirati `code` na lokalizovane poruke; ne oslanjati se na `message`.
- Sve tri forme (registracija, admin kreiranje, admin reset) koriste isto pravilo (jedan zajednički validator).
- Predlog feature naziva: `password-policy-validation`.
