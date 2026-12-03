namespace GameStoreServer.Services;

public abstract class DomainException(int statusCode, string title, string detail) : Exception(detail)
{
    public int StatusCode { get; } = statusCode;
    public string Title { get; } = title;
}

public sealed class DomainValidationException(string detail)
    : DomainException(StatusCodes.Status400BadRequest, "Validation Error", detail);

public sealed class UnauthorizedDomainException(string detail)
    : DomainException(StatusCodes.Status401Unauthorized, "Unauthorized", detail);

public sealed class ForbiddenDomainException(string detail)
    : DomainException(StatusCodes.Status403Forbidden, "Forbidden", detail);

public sealed class NotFoundDomainException(string detail)
    : DomainException(StatusCodes.Status404NotFound, "Not Found", detail);

public sealed class ConflictDomainException(string detail)
    : DomainException(StatusCodes.Status409Conflict, "Conflict", detail);
