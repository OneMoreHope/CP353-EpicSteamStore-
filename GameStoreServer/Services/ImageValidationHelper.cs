using System.Text.RegularExpressions;

namespace GameStoreServer.Services;

public sealed record ValidatedImageFile(string FileName, string ContentType, byte[] Data);

/// <summary>
/// Validates uploaded images using file size, extension whitelist, MIME type, AND binary magic bytes.
/// Prevents disguised HTML/SVG/script uploads from reaching static file storage.
/// </summary>
public static partial class ImageValidationHelper
{
    public const long MaxImageBytes = 5 * 1024 * 1024;

    private static readonly Dictionary<string, string> ExtToMime = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".png"] = "image/png",
        [".webp"] = "image/webp",
        [".gif"] = "image/gif"
    };

    private static readonly Dictionary<string, string> MimeToDefaultExt = new(StringComparer.OrdinalIgnoreCase)
    {
        ["image/jpeg"] = ".jpg",
        ["image/png"] = ".png",
        ["image/webp"] = ".webp",
        ["image/gif"] = ".gif"
    };

    [GeneratedRegex(@"[^a-zA-Z0-9._-]+")]
    private static partial Regex UnsafeFileCharsRegex();

    public static async Task<ValidatedImageFile> ReadAndValidateAsync(IFormFile? file, CancellationToken ct)
    {
        if (file == null || file.Length == 0)
        {
            throw new DomainValidationException("Empty image file is not allowed.");
        }
        if (file.Length > MaxImageBytes)
        {
            throw new DomainValidationException($"Image \"{file.FileName}\" exceeds the 5 MB limit.");
        }

        var rawExt = Path.GetExtension(file.FileName ?? "");
        if (string.IsNullOrEmpty(rawExt) || !ExtToMime.ContainsKey(rawExt))
        {
            throw new DomainValidationException(
                $"Unsupported file extension for \"{file.FileName}\". Upload JPG, PNG, WebP, or GIF.");
        }

        await using var ms = new MemoryStream((int)Math.Min(file.Length, MaxImageBytes));
        await file.CopyToAsync(ms, ct);
        var data = ms.ToArray();

        var detectedMime = DetectMimeFromMagicBytes(data);
        if (detectedMime == null)
        {
            throw new DomainValidationException(
                $"File \"{file.FileName}\" is not a valid JPG, PNG, WebP, or GIF image.");
        }

        var canonicalExt = rawExt.Equals(".jpeg", StringComparison.OrdinalIgnoreCase) && detectedMime == "image/jpeg"
            ? ".jpeg"
            : MimeToDefaultExt[detectedMime];

        var baseName = Path.GetFileNameWithoutExtension(file.FileName ?? "image");
        var sanitizedBase = UnsafeFileCharsRegex().Replace(baseName, "-").Trim('-', '.');
        if (string.IsNullOrWhiteSpace(sanitizedBase)) sanitizedBase = "image";
        if (sanitizedBase.Length > 120) sanitizedBase = sanitizedBase[..120];

        var safeName = $"{sanitizedBase}{canonicalExt}";
        return new ValidatedImageFile(safeName, detectedMime, data);
    }

    private static string? DetectMimeFromMagicBytes(ReadOnlySpan<byte> bytes)
    {
        // JPEG: FF D8 FF
        if (bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            return "image/jpeg";
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (bytes.Length >= 8 &&
            bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47 &&
            bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A)
        {
            return "image/png";
        }

        // GIF87a / GIF89a: 47 49 46 38 (37|39) 61
        if (bytes.Length >= 6 &&
            bytes[0] == 0x47 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x38 &&
            (bytes[4] == 0x37 || bytes[4] == 0x39) && bytes[5] == 0x61)
        {
            return "image/gif";
        }

        // WebP: RIFF....WEBP
        if (bytes.Length >= 12 &&
            bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 &&
            bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50)
        {
            return "image/webp";
        }

        return null;
    }
}
