using System.Text.Json;
using Microsoft.Data.Sqlite;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

var dbPath = Path.Combine(app.Environment.ContentRootPath, "mare.db");
var connectionString = $"Data Source={dbPath}";

using (var db = new SqliteConnection(connectionString))
{
    db.Open();
    var command = db.CreateCommand();
    command.CommandText = """
        CREATE TABLE IF NOT EXISTS articles (
          id TEXT PRIMARY KEY, title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
          category TEXT NOT NULL, summary TEXT NOT NULL, body TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'draft', "references" TEXT NOT NULL DEFAULT '[]',
          keywords TEXT NOT NULL DEFAULT '[]', updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS taxonomy (
          name TEXT PRIMARY KEY, parent TEXT NULL
        );
        CREATE TABLE IF NOT EXISTS article_links (
          source_slug TEXT NOT NULL, target_slug TEXT NOT NULL, relation TEXT NOT NULL,
          PRIMARY KEY (source_slug, target_slug, relation)
        );
        CREATE TABLE IF NOT EXISTS revisions (
          id INTEGER PRIMARY KEY AUTOINCREMENT, article_id TEXT NOT NULL,
          body TEXT NOT NULL, note TEXT NOT NULL, created_at TEXT NOT NULL
        );
        """;
    command.ExecuteNonQuery();
}

var cataloguePath = Path.Combine(app.Environment.ContentRootPath, "library", "mare_ingenii_library", "metadata", "catalogue.json");
if (File.Exists(cataloguePath))
{
    using var db = new SqliteConnection(connectionString);
    db.Open();
    using var document = JsonDocument.Parse(File.ReadAllText(cataloguePath));
    foreach (var item in document.RootElement.EnumerateArray())
    {
        var insert = db.CreateCommand();
        insert.CommandText = """
            INSERT INTO articles (id,title,slug,category,summary,body,status,"references",keywords,updated_at)
            VALUES ($id,$title,$slug,$category,$summary,$body,$status,$refs,$keywords,$updated)
            ON CONFLICT(slug) DO UPDATE SET
              title=excluded.title, category=excluded.category, summary=excluded.summary,
              body=excluded.body, updated_at=excluded.updated_at
            """;
        insert.Parameters.AddWithValue("$id", item.GetProperty("id").GetString());
        insert.Parameters.AddWithValue("$title", item.GetProperty("title").GetString());
        insert.Parameters.AddWithValue("$slug", item.GetProperty("slug").GetString());
        insert.Parameters.AddWithValue("$category", item.GetProperty("category").GetString());
        insert.Parameters.AddWithValue("$summary", item.GetProperty("summary").GetString());
        insert.Parameters.AddWithValue("$body", item.GetProperty("body").GetString());
        insert.Parameters.AddWithValue("$status", "draft");
        insert.Parameters.AddWithValue("$refs", item.TryGetProperty("references", out var refs) ? refs.GetRawText() : "[]");
        insert.Parameters.AddWithValue("$keywords", item.TryGetProperty("keywords", out var keywords) ? keywords.GetRawText() : "[]");
        insert.Parameters.AddWithValue("$updated", item.TryGetProperty("last_researched", out var updated) ? updated.GetString() : DateTime.UtcNow.ToString("O"));
        insert.ExecuteNonQuery();
    }
}

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/api/articles", (string? q) =>
{
    var results = new List<object>();
    using var db = new SqliteConnection(connectionString);
    db.Open();
    var command = db.CreateCommand();
    command.CommandText = q is null
        ? "SELECT id,title,slug,category,summary,status FROM articles WHERE status='published' ORDER BY title LIMIT 100"
        : "SELECT id,title,slug,category,summary,status FROM articles WHERE status='published' AND (title LIKE $q OR summary LIKE $q OR category LIKE $q) ORDER BY title LIMIT 100";
    if (q is not null) command.Parameters.AddWithValue("$q", $"%{q}%");
    using var reader = command.ExecuteReader();
    while (reader.Read()) results.Add(new
    {
        id = reader.GetString(0), title = reader.GetString(1), slug = reader.GetString(2),
        category = reader.GetString(3), summary = reader.GetString(4), status = reader.GetString(5)
    });
    return Results.Json(results);
});

app.MapGet("/api/articles/{slug}", (string slug) =>
{
    using var db = new SqliteConnection(connectionString);
    db.Open();
    var command = db.CreateCommand();
    command.CommandText = "SELECT id,title,slug,category,summary,body,status,\"references\",keywords FROM articles WHERE slug=$slug AND status='published'";
    command.Parameters.AddWithValue("$slug", slug);
    using var reader = command.ExecuteReader();
    if (!reader.Read()) return Results.NotFound();
    return Results.Json(new
    {
        id = reader.GetString(0), title = reader.GetString(1), slug = reader.GetString(2),
        category = reader.GetString(3), summary = reader.GetString(4), body = reader.GetString(5),
        status = reader.GetString(6), references = JsonDocument.Parse(reader.GetString(7)).RootElement,
        keywords = JsonDocument.Parse(reader.GetString(8)).RootElement
    });
});

app.MapPost("/api/articles/{slug}/publish", (HttpContext context, string slug) =>
{
    var requiredKey = Environment.GetEnvironmentVariable("MARE_INGENII_OWNER_KEY");
    if (string.IsNullOrWhiteSpace(requiredKey)) return Results.StatusCode(503);
    if (!context.Request.Headers.TryGetValue("X-Owner-Key", out var suppliedKey) || suppliedKey != requiredKey)
        return Results.Unauthorized();
    using var db = new SqliteConnection(connectionString);
    db.Open();
    var command = db.CreateCommand();
    command.CommandText = "UPDATE articles SET status='published',updated_at=$now WHERE slug=$slug";
    command.Parameters.AddWithValue("$slug", slug);
    command.Parameters.AddWithValue("$now", DateTime.UtcNow.ToString("O"));
    var count = command.ExecuteNonQuery();
    return count == 0 ? Results.NotFound() : Results.Ok(new { status = "published", slug });
});

app.MapPost("/api/articles/{slug}/unpublish", (HttpContext context, string slug) =>
{
    var requiredKey = Environment.GetEnvironmentVariable("MARE_INGENII_OWNER_KEY");
    if (string.IsNullOrWhiteSpace(requiredKey)) return Results.StatusCode(503);
    if (!context.Request.Headers.TryGetValue("X-Owner-Key", out var suppliedKey) || suppliedKey != requiredKey)
        return Results.Unauthorized();
    using var db = new SqliteConnection(connectionString);
    db.Open();
    var command = db.CreateCommand();
    command.CommandText = "UPDATE articles SET status='draft',updated_at=$now WHERE slug=$slug";
    command.Parameters.AddWithValue("$slug", slug);
    command.Parameters.AddWithValue("$now", DateTime.UtcNow.ToString("O"));
    var count = command.ExecuteNonQuery();
    return count == 0 ? Results.NotFound() : Results.Ok(new { status = "draft", slug });
});

app.MapGet("/api/studio/articles", (HttpContext context) =>
{
    var requiredKey = Environment.GetEnvironmentVariable("MARE_INGENII_OWNER_KEY");
    if (string.IsNullOrWhiteSpace(requiredKey)) return Results.StatusCode(503);
    if (!context.Request.Headers.TryGetValue("X-Owner-Key", out var suppliedKey) || suppliedKey != requiredKey)
        return Results.Unauthorized();

    var results = new List<object>();
    using var db = new SqliteConnection(connectionString);
    db.Open();
    var command = db.CreateCommand();
    command.CommandText = "SELECT id,title,slug,category,status FROM articles ORDER BY title";
    using var reader = command.ExecuteReader();
    while (reader.Read()) results.Add(new
    {
        id = reader.GetString(0), title = reader.GetString(1), slug = reader.GetString(2),
        category = reader.GetString(3), status = reader.GetString(4)
    });
    return Results.Json(results);
});

app.MapGet("/api/health", () => Results.Json(new { status = "ok", name = "Mare Ingenii", articles = CountArticles(), version = "1.0.0-foundation" }));

int CountArticles()
{
    using var db = new SqliteConnection(connectionString);
    db.Open();
    var command = db.CreateCommand();
    command.CommandText = "SELECT COUNT(*) FROM articles";
    return Convert.ToInt32(command.ExecuteScalar());
}

app.Run();
