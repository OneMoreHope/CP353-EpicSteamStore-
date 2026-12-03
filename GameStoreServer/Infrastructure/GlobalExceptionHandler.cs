using GameStoreServer.Services;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace GameStoreServer.Infrastructure;

public sealed class GlobalExceptionHandler(
    IHostEnvironment environment,
    ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var (status, title, detail) = MapException(exception);

        if (status >= 500)
        {
            logger.LogError(exception, "Unhandled exception on {Method} {Path}",
                httpContext.Request.Method, httpContext.Request.Path);
        }
        else
        {
            logger.LogWarning("Handled {Status} ({Title}) on {Method} {Path}: {Detail}",
                status, title, httpContext.Request.Method, httpContext.Request.Path, detail);
        }

        var problem = new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = detail,
            Instance = httpContext.Request.Path
        };
        problem.Extensions["traceId"] = httpContext.TraceIdentifier;

        httpContext.Response.StatusCode = status;
        await httpContext.Response.WriteAsJsonAsync(
            problem,
            options: null,
            contentType: "application/problem+json",
            cancellationToken: cancellationToken);
        return true;
    }

    private (int Status, string Title, string Detail) MapException(Exception ex) => ex switch
    {
        DomainException domain => (domain.StatusCode, domain.Title, domain.Message),

        DbUpdateConcurrencyException => (
            StatusCodes.Status409Conflict,
            "Concurrency Conflict",
            "The resource was modified concurrently by another request. Please retry."),

        DbUpdateException dbEx when dbEx.InnerException is PostgresException pg => MapPostgresException(pg),

        BadHttpRequestException badReq => (
            StatusCodes.Status400BadRequest,
            "Bad Request",
            badReq.Message),

        OperationCanceledException => (
            StatusCodes.Status400BadRequest,
            "Request Cancelled",
            "The request was cancelled before completion."),

        _ => (
            StatusCodes.Status500InternalServerError,
            "Internal Server Error",
            environment.IsDevelopment()
                ? ex.Message
                : "An unexpected error occurred. Please try again later.")
    };

    private static (int Status, string Title, string Detail) MapPostgresException(PostgresException pg) => pg.SqlState switch
    {
        PostgresErrorCodes.UniqueViolation => (
            StatusCodes.Status409Conflict,
            "Conflict",
            "A record with the same unique key already exists."),
        PostgresErrorCodes.ForeignKeyViolation => (
            StatusCodes.Status409Conflict,
            "Reference Conflict",
            "The operation conflicts with existing related records."),
        PostgresErrorCodes.CheckViolation => (
            StatusCodes.Status400BadRequest,
            "Constraint Violation",
            "One or more field values violate database constraints."),
        PostgresErrorCodes.StringDataRightTruncation => (
            StatusCodes.Status400BadRequest,
            "Validation Error",
            "Input text exceeds the maximum allowed column length."),
        _ => (
            StatusCodes.Status500InternalServerError,
            "Database Error",
            "A database error occurred while processing the request.")
    };
}
