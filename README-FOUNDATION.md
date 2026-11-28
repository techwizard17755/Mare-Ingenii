# Mare Ingenii

The imported starter library is preserved under `library/mare_ingenii_library`. On startup, catalogue entries are imported into SQLite as drafts; they are never published automatically.

## Run

Set an owner key and start the server:

```powershell
$env:MARE_INGENII_OWNER_KEY="choose-a-long-random-key"
dotnet run --project "C:\Scomputing\Mare Ingenii\MareIngenii.csproj" --urls http://127.0.0.1:5201
```

Open `http://127.0.0.1:5201`. Studio publication endpoints require `X-Owner-Key`.
