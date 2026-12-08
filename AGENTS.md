# Panduan Proyek Capstone (Wajib Dibaca AI & Tim)

Dokumen ini adalah aturan bersama untuk semua anggota tim dan AI assistant. Tujuannya: kode rapi, konsisten, mudah di-maintain, aman, cepat, dan tidak overengineering. Bagian `<laravel-boost-guidelines>` di bawah dikelola otomatis oleh Laravel Boost — **jangan edit bagian itu**, tulis aturan proyek di bagian ini saja.

## 1. Tech Stack (Jangan Ganti Tanpa Diskusi Tim)

| Area | Teknologi |
|---|---|
| Backend | PHP 8.4, Laravel 13, Fortify (auth), Spatie Laravel Permission (role & permission) |
| Frontend | React 19 + TypeScript, Inertia.js v3, Wayfinder (route type-safe) |
| Styling | Tailwind CSS v4, komponen shadcn/ui (Radix) di `resources/js/components/ui`, ikon `lucide-react`, toast `sonner` |
| Build | Vite Plus (`vp`) |
| Database | MySQL |
| Testing & Quality | Pest, Larastan (PHPStan), Pint, `vp check` (lint/format frontend), `tsc` |
| Package manager | **npm** (jangan pakai pnpm/yarn/bun, jangan commit `pnpm-lock.yaml`/`yarn.lock`) |

- Jangan menambah dependency (composer/npm) tanpa persetujuan tim. Cek dulu apakah fitur bisa dibuat dengan yang sudah ada.
- Menjalankan proyek: `composer run dev`. Sebelum push: `composer run ci:check` (atau minimal `vendor/bin/pint --dirty`, `npm run check`, `npm run types:check`, `php artisan test --compact`).

## 2. Prinsip Umum

- **KISS & YAGNI**: tulis solusi paling sederhana yang benar. Jangan buat abstraksi (Repository, Service, Interface, Factory, DTO, Event) "untuk jaga-jaga". Buat abstraksi baru hanya jika logika yang sama dipakai di 3+ tempat atau controller sudah terlalu besar.
- **Ikuti pola yang sudah ada**. Sebelum membuat file baru, lihat file sejenis (contoh acuan: `ItemController`, `StoreItemRequest`, `Item` model, `pages/master/units/index.tsx`).
- Satu PR/commit = satu tujuan. Jangan mencampur refactor besar dengan fitur baru.
- Nama variabel/method deskriptif dalam bahasa Inggris (`lowStockCount`, bukan `lsc`). Teks yang tampil ke user dan pesan validasi dalam **Bahasa Indonesia**.
- Hapus kode mati, `console.log`, `dd()`, `dump()`, dan komentar yang hanya mengulang kode.

## 3. Backend (Laravel)

### Struktur
- Controller dikelompokkan per modul: `App\Http\Controllers\{Master,Admin,Settings}`. Route dikelompokkan per file: `routes/master.php`, `routes/users.php`, `routes/settings.php` lalu di-`require` dari `routes/web.php`.
- Gunakan resource controller (`index`, `store`, `update`, `destroy`) dan named route (`master.items.index`).
- Validasi **selalu** di Form Request (`Store*Request` / `Update*Request`), lengkap dengan `messages()` berbahasa Indonesia. Jangan validasi di controller.
- Di controller pakai `$request->validated()`, **jangan** `$request->all()`.
- Operasi yang menulis ke lebih dari satu tabel wajib dibungkus `DB::transaction()`.
- Feedback ke user via `Inertia::flash('toast', ['type' => 'success', 'message' => '...'])` lalu `return to_route(...)`.
- Query yang dipakai berulang dijadikan local scope dengan atribut `#[Scope]` di model (lihat `Item::search()`, `Item::lowStock()`).
- Model: definisikan `$fillable`, `casts()` sebagai method, dan return type relasi + PHPDoc generic (`@return BelongsTo<Category, $this>`).
- Kode PHP wajib: return type & type hint lengkap, constructor property promotion, kurung kurawal di semua control structure, Enum key TitleCase.

### Performa & Query (Wajib)
- **Hindari N+1**: setiap relasi yang ditampilkan wajib di-eager load dengan `with()`, dan pilih kolom seperlunya: `->with(['category:id,name', 'unit:id,code,name'])`. Jangan akses relasi di dalam loop tanpa eager load.
- Untuk jumlah/agregat relasi gunakan `withCount()`, `withSum()`, `withExists()` — **jangan** `$model->relation->count()` di loop.
- Statistik/ringkasan dihitung dalam **satu query agregat** (`selectRaw('SUM(CASE WHEN ... THEN 1 ELSE 0 END) as ...')`), bukan beberapa query terpisah atau menghitung di PHP.
- Data list **selalu dipaginasi** (`->paginate($perPage)->withQueryString()`), `per_page` dibatasi whitelist (`[10, 25, 50, 100]`). Dilarang `->get()` / `::all()` untuk tabel yang bisa tumbuh besar.
- Untuk dropdown/opsi, ambil kolom yang dibutuhkan saja: `->get(['id', 'name'])`.
- Filter & sort dilakukan di database (`when()`, `where()`, `orderBy()`), bukan di Collection PHP.
- Insert/update massal pakai `insert()`, `upsert()`, atau `createMany()` — jangan `create()` di dalam loop jika bisa dihindari.
- Proses data besar pakai `chunkById()` / `lazyById()`.
- Tambahkan index database pada kolom yang sering di-`where`, `orderBy`, atau dipakai sebagai foreign key.
- Gunakan `exists()` untuk cek keberadaan data, bukan `count() > 0` atau `first()`.

### Keamanan (Wajib)
- Semua route aplikasi berada di dalam middleware `['auth', 'verified']`.
- Otorisasi pakai Spatie Permission: middleware `role_or_permission:...` di route (lihat `routes/users.php`) dan/atau `authorize()` di Form Request. Jangan hanya menyembunyikan tombol di frontend — **backend wajib mengecek izin**.
- Penamaan permission: `{modul}.{aksi}`, contoh `master.items.view`, `master.items.manage`, `users.manage`. Daftar lengkap ada di `docs/hak-akses.md` dan `RolePermissionSeeder`.
- Contoh route: `index` → `role_or_permission:admin|master.items.view|master.items.manage`, aksi tulis → `role_or_permission:admin|master.items.manage` (lihat `routes/master.php`).
- Kolom sort/filter dari request **wajib di-whitelist** (`in_array($sortBy, [...], true)`) sebelum masuk ke `orderBy()`. Jangan pernah memasukkan input user langsung ke `orderBy`, `DB::raw`, `selectRaw`, atau `whereRaw` — gunakan parameter binding (`?`).
- Jangan matikan proteksi CSRF, mass assignment (`$guarded = []`), atau escaping output.
- Jangan pernah mengirim data sensitif (password, token, `two_factor_secret`, `remember_token`) ke props Inertia. Kirim hanya kolom yang dibutuhkan halaman.
- Rahasia hanya di `.env` (tidak di-commit). Akses lewat `config()`, bukan `env()` di luar file config.
- Upload file: validasi `mimes`, `max`, simpan via `Storage`, jangan percaya nama file dari user.
- Cegah user menghapus/menurunkan role dirinya sendiri atau role admin terakhir.

## 4. Frontend (React + Inertia + TypeScript)

- Halaman di `resources/js/pages/{modul}/{fitur}/index.tsx`, nama file **kebab-case**, komponen **PascalCase**.
- **Gunakan ulang komponen yang ada** sebelum membuat baru:
  - `@/components/common`: `PageContainer`, `PageHeader`, `DataTable`, `FilterBar`, `SearchInput`, `FilterSelect`, `Pagination`, `FormField`, `ConfirmDialog`, `EmptyState`, `StatCard`, `StatusBadge`, `SectionCard`.
  - `@/components/ui`: komponen shadcn (Button, Dialog, Input, Select, Table, dll.).
- URL/route **wajib** lewat Wayfinder (`import { index, store } from '@/routes/master/units'`). Dilarang hardcode URL seperti `'/master/units'`.
- Form pakai `useForm` dari Inertia; tampilkan error per field via `FormField`, tombol submit disabled + `Spinner` saat `processing`.
- Hapus data selalu lewat `ConfirmDialog`.
- Tipe data didefinisikan di `@/types` dan props halaman diberi tipe `Props`. Dilarang `any`.
- Format tanggal & angka dengan `Intl` locale `id-ID` (Rupiah: `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' })`).
- Jangan menyimpan data server ke state lokal lalu memfilter di client — filter/sort/paginasi lewat query string ke server (`router.get(..., { preserveState: true, preserveScroll: true, replace: true })`).
- Search input wajib di-debounce agar tidak membanjiri request.
- Jangan pakai `dangerouslySetInnerHTML`.

## 5. Tampilan (UI) — Hindari "AI Slop"

Aplikasi ini adalah **aplikasi bisnis/inventori**: utamakan jelas, padat informasi, dan konsisten, bukan dekoratif.

**Lakukan:**
- Pakai design token yang ada (`bg-background`, `text-foreground`, `text-muted-foreground`, `bg-card`, `border-border`, `bg-primary`, `text-destructive`, `bg-brand`). Jangan hardcode warna hex/`bg-blue-500` sembarangan.
- Tipografi dan spacing konsisten dengan halaman yang sudah ada (font `Instrument Sans`, radius dari `--radius`).
- **Konsistensi kontainer & jarak ke sidebar/header (Wajib)**: seluruh halaman internal (daftar, detail, maupun form terpisah) **wajib** memakai `<PageContainer>` standar tanpa menimpa `maxWidth` menjadi lebih sempit atau mengubah padding luarnya (`p-4 sm:p-6`), agar jarak konten terhadap sidebar dan header selalu sejajar di semua halaman. Jika halaman form perlu lebih padat, atur jarak di **dalam** form (`space-y-3.5`/`space-y-4`, `SectionCard compact`), bukan lebar/padding luar `PageContainer`.
- Hierarki jelas: satu tombol primary per area, aksi sekunder `variant="outline"`/`ghost`, aksi berbahaya `variant="destructive"`.
- Tabel rapi: angka rata kanan, status pakai `StatusBadge`, aksi baris di `DropdownMenu`.
- Selalu sediakan state: loading (skeleton/spinner), kosong (`EmptyState`), dan error.
- Responsif (mobile minimal bisa dipakai) dan mendukung dark mode (`dark:`).
- Aksesibel: semua input punya `Label`, tombol ikon punya `aria-label`/`sr-only`, kontras cukup.
- Copywriting singkat, jelas, Bahasa Indonesia yang konsisten ("Simpan", "Batal", "Hapus").

**Jangan:**
- Gradient ungu-biru, glassmorphism, glow, blob, shadow berlebihan, atau animasi yang tidak punya fungsi.
- Emoji sebagai ikon, ikon di setiap teks, atau ilustrasi generik.
- Card bertumpuk di dalam card, hero section besar di halaman internal/dashboard.
- Teks marketing kosong ("Supercharge your workflow ✨", "Seamless experience").
- Membuat gaya/komponen baru yang berbeda dari halaman lain untuk hal yang sama.

## 6. Testing

- Setiap fitur/perubahan logika backend wajib punya feature test Pest (contoh: `tests/Feature/MasterDataTest.php`, `tests/Feature/UserManagementTest.php`).
- Uji: jalur sukses, validasi gagal, dan **otorisasi** (user tanpa izin mendapat 403 / redirect).
- Gunakan factory, bukan insert manual. Jalankan test yang relevan saja: `php artisan test --compact --filter=NamaTest`.

## 7. Dokumentasi & Catatan (Wajib)

- Setiap fitur baru, perbaikan bug, perubahan database, atau perubahan hak akses **wajib** membuat satu file catatan di `docs/catatan/YYYY-MM-DD-judul-singkat.md` mengikuti template di `docs/README.md` (Latar Belakang, Perubahan, Dampak, Pengujian, Tindak Lanjut).
- Perubahan role/permission wajib memperbarui `docs/hak-akses.md`.
- Catatan ikut dalam commit/PR yang sama dengan kodenya. AI assistant wajib membuat catatan ini tanpa perlu diminta.
- Tulis singkat dalam Bahasa Indonesia; tunjuk file yang diubah, jangan menyalin kode.

## 8. Git & Kolaborasi

- Jangan commit langsung ke `main`; buat branch `feature/nama-fitur` atau `fix/nama-bug`, lalu Pull Request dan minta review teman.
- Pesan commit jelas dalam Bahasa Indonesia, contoh: `tambah filter stok menipis di master barang`.
- Jangan commit: `.env`, `vendor/`, `node_modules/`, `public/build/`, file lock selain `composer.lock` & `package-lock.json`.
- Migration yang sudah di-merge ke `main` **jangan diedit** — buat migration baru.
- Pastikan `composer run ci:check` lolos sebelum membuat PR.
- AI assistant **tidak boleh** commit atau push kecuali diminta secara eksplisit; biarkan anggota tim yang melakukan commit.

<laravel-boost-guidelines>
=== foundation rules ===

# Laravel Boost Guidelines

## Foundational Context

This application is a Laravel application running on PHP 8.4. Always use the APIs that match the installed major version of each package — do not assume a version.

Before relying on a package's API, confirm its installed version:
- PHP packages: run `composer show --direct` to list direct dependencies with versions, or `composer show <vendor/package>` for a single package.
- JS packages: check `package.json` for the installed versions.

## Skills Activation

This project has domain-specific skills available in `**/skills/**`. You MUST activate the relevant skill whenever you work in that domain—don't wait until you're stuck.

## Conventions

- You must follow all existing code conventions used in this application. When creating or editing a file, check sibling files for the correct structure, approach, and naming.
- Use descriptive names for variables and methods. For example, `isRegisteredForDiscounts`, not `discount()`.
- Check for existing components to reuse before writing a new one.

## Verification Scripts

- Do not create verification scripts or tinker when tests cover that functionality and prove they work. Unit and feature tests are more important.

## Application Structure & Architecture

- Stick to existing directory structure; don't create new base folders without approval.
- Do not change the application's dependencies without approval.

## Frontend Bundling

- If a frontend change doesn't show in the UI or you get a "Unable to locate file in Vite manifest" error, run `npm run build` or ask the user to run `npm run dev` or `composer run dev`.

## Documentation Files

- You must only create documentation files if explicitly requested by the user.

=== boost rules ===

# Laravel Boost

## Tools

- Laravel Boost is an MCP server with tools designed specifically for this application. Prefer Boost tools over manual alternatives like shell commands or file reads.
- Use `database-query` to run read-only queries against the database instead of writing raw SQL in tinker.
- Use `database-schema` to inspect table structure before writing migrations or models.
- Use `get-absolute-url` to resolve the correct scheme, domain, and port for project URLs. Always use this before sharing a URL with the user.
- Use `browser-logs` to read browser logs, errors, and exceptions. Only recent logs are useful, ignore old entries.

## Searching Documentation (IMPORTANT)

- Use `search-docs` before changes that depend on Laravel ecosystem APIs, behavior, configuration, or version-specific syntax. Skip it for copy-only edits and other changes where package documentation is irrelevant. Reuse sufficient results already in context instead of searching again.
- Pass a `packages` array to scope results when you know which packages are relevant.
- Use multiple broad, topic-based queries: `['rate limiting', 'routing rate limiting', 'routing']`. Expect the most relevant results first.
- Do not add package names to queries because package info is already shared. Use `test resource table`, not `filament 4 test resource table`.

### Search Syntax

1. Use words for auto-stemmed AND logic: `rate limit` matches both "rate" AND "limit".
2. Use `"quoted phrases"` for exact position matching: `"infinite scroll"` requires adjacent words in order.
3. Combine words and phrases for mixed queries: `middleware "rate limit"`.
4. Use multiple queries for OR logic: `queries=["authentication", "middleware"]`.

## Project Rules

- This project contains committed, area-grouped rules in `.ai/rules` when that directory exists, including path-scoped framework guidelines under `.ai/rules/boost`. Before you enter plan mode or create/edit any file, you MUST first: open @.ai/rules/index.md (it maps file globs to rule files), read every rule file whose globs cover the path(s) in scope, and run `grep -rin 'keyword' .ai/rules` to catch what a path match alone misses. Do not write code until you have read and are following every matching rule. If `.ai/rules` does not exist, continue without it.

## Artisan

- Run Artisan commands directly via the command line (e.g., `php artisan route:list`). Use `php artisan list` to discover available commands and `php artisan [command] --help` to check parameters.
- Inspect routes with `php artisan route:list`. Filter with: `--method=GET`, `--name=users`, `--path=api`, `--except-vendor`, `--only-vendor`.
- Read configuration values using dot notation: `php artisan config:show app.name`, `php artisan config:show database.default`. Or read config files directly from the `config/` directory.

## Tinker

- Execute PHP in app context for debugging and testing code. Do not create models without user approval, prefer tests with factories instead. Prefer existing Artisan commands over custom tinker code.
- Always use single quotes to prevent shell expansion: `php artisan tinker --execute 'Your::code();'`
  - Double quotes for PHP strings inside: `php artisan tinker --execute 'User::where("active", true)->count();'`

=== php rules ===

# PHP

- Always use curly braces for control structures, even for single-line bodies.
- Use PHP 8 constructor property promotion: `public function __construct(public GitHub $github) { }`. Do not leave empty zero-parameter `__construct()` methods unless the constructor is private.
- Use explicit return type declarations and type hints for all method parameters: `function isAccessible(User $user, ?string $path = null): bool`
- Use TitleCase for Enum keys: `FavoritePerson`, `BestLake`, `Monthly`.
- Prefer PHPDoc blocks over inline comments. Only add inline comments for exceptionally complex logic.
- Use array shape type definitions in PHPDoc blocks.

=== deployments rules ===

# Deployment

- Laravel can be deployed using [Laravel Cloud](https://cloud.laravel.com/), which is the fastest way to deploy and scale production Laravel applications.
- Activate the `deploying-to-cloud` skill whenever deploying to Laravel Cloud, configuring Cloud environments or resources, using the Cloud CLI, or troubleshooting Cloud deployments.

=== tests rules ===

# Test Enforcement

- Add or update tests for behavior and logic changes when a test provides meaningful regression coverage.
- Pure copy, styling, and layout-only changes do not require new or updated tests.
- When test coverage applies, run the affected tests and ensure they pass.
- Test the changed behavior and its important failure modes, but do not add tests beyond them.
- Read the `testing-best-practices` skill before writing tests.

=== inertia-laravel/core rules ===

# Inertia

- Inertia creates fully client-side rendered SPAs without modern SPA complexity, leveraging existing server-side patterns.
- Components live in `resources/js/pages` (unless specified in `vite.config.js`). Use `Inertia::render()` for server-side routing instead of Blade views.
- ALWAYS use `search-docs` tool for version-specific Inertia documentation and updated code examples.
- IMPORTANT: Activate `inertia-react-development` when working with Inertia client-side patterns.

# Inertia v3

- Use all Inertia features from v1, v2, and v3. Check the documentation before making changes to ensure the correct approach.
- New v3 features: standalone HTTP requests (`useHttp` hook), optimistic updates with automatic rollback, layout props (`useLayoutProps` hook), instant visits, simplified SSR via `@inertiajs/vite` plugin, custom exception handling for error pages.
- Carried over from v2: deferred props, infinite scroll, merging props, polling, prefetching, once props, flash data.
- When using deferred props, add an empty state with a pulsing or animated skeleton.
- Axios has been removed. Use the built-in XHR client with interceptors, or install Axios separately if needed.
- `Inertia::lazy()` / `LazyProp` has been removed. Use `Inertia::optional()` instead.
- Prop types (`Inertia::optional()`, `Inertia::defer()`, `Inertia::merge()`) work inside nested arrays with dot-notation paths.
- SSR works automatically in Vite dev mode with `@inertiajs/vite` - no separate Node.js server needed during development.
- Event renames: `invalid` is now `httpException`, `exception` is now `networkError`.
- `router.cancel()` replaced by `router.cancelAll()`.
- The `future` configuration namespace has been removed - all v2 future options are now always enabled.

=== laravel/core rules ===

# Do Things the Laravel Way

- Use `php artisan make:` commands to create new files (i.e. migrations, controllers, models, etc.). You can list available Artisan commands using `php artisan list` and check their parameters with `php artisan [command] --help`.
- If you're creating a generic PHP class, use `php artisan make:class`.
- Pass `--no-interaction` to all Artisan commands to ensure they work without user input. You should also pass the correct `--options` to ensure correct behavior.

### Model Creation

- When creating new models, create useful factories and seeders for them too. Ask the user if they need any other things, using `php artisan make:model --help` to check the available options.

## APIs & Eloquent Resources

- For APIs, default to using Eloquent API Resources and API versioning unless existing API routes do not, then you should follow existing application convention.

## URL Generation

- When generating links to other pages, prefer named routes and the `route()` function.

## Testing

- When creating models for tests, use the factories for the models. Check if the factory has custom states that can be used before manually setting up the model.
- Faker: Use methods such as `$this->faker->word()` or `fake()->randomDigit()`. Follow existing conventions whether to use `$this->faker` or `fake()`.
- When creating tests, make use of `php artisan make:test [options] {name}` to create a feature test, and pass `--unit` to create a unit test. Most tests should be feature tests.

=== wayfinder/core rules ===

# Laravel Wayfinder

Use Wayfinder to generate TypeScript functions for Laravel routes. Import from `@/actions/` (controllers) or `@/routes/` (named routes).

=== pint/core rules ===

# Laravel Pint Code Formatter

- If you have modified any PHP files, you must run `vendor/bin/pint --dirty --format agent` before finalizing changes to ensure your code matches the project's expected style.
- Do not run `vendor/bin/pint --test --format agent`, simply run `vendor/bin/pint --format agent` to fix any formatting issues.

=== pest/core rules ===

# Pest

- This project uses Pest. Create tests with `php artisan make:test --pest {name}`.
- Do not include the test suite directory in `{name}`. Use `SomeFeatureTest`, not `Feature/SomeFeatureTest`.
- Read the `testing-best-practices` skill for guidance on coverage, naming, structure, dependency isolation, and review.
- Do not delete tests or test files without approval. They are part of the application.

## Running Tests

- Run the narrowest set of tests that covers the change. Pass a file path or `--filter=testName` to `php artisan test --compact`.
- Rerun a test after each change to it.
- Run `vendor/bin/pest` to call the test runner directly. It accepts the same file path and `--filter=testName` arguments.

=== inertia-react/core rules ===

# Inertia + React

- IMPORTANT: Activate `inertia-react-development` when working with Inertia React client-side patterns.

</laravel-boost-guidelines>
