using Microsoft.AspNetCore.Http;

namespace Gon.ServiceDefaults;

/// <summary>Helpers that return RFC 9457 problem responses with a stable machine-readable <c>code</c>.</summary>
public static class Errors
{
    public static IResult Problem(int status, string code, string detail) =>
        Results.Problem(
            statusCode: status,
            title: code,
            detail: detail,
            extensions: new Dictionary<string, object?> { ["code"] = code });

    public static IResult BadRequest(string code, string detail) => Problem(StatusCodes.Status400BadRequest, code, detail);
    public static IResult Conflict(string code, string detail) => Problem(StatusCodes.Status409Conflict, code, detail);
    public static IResult Forbidden(string code, string detail) => Problem(StatusCodes.Status403Forbidden, code, detail);
    public static IResult NotFound(string code, string detail) => Problem(StatusCodes.Status404NotFound, code, detail);
    public static IResult Unauthorized(string code, string detail) => Problem(StatusCodes.Status401Unauthorized, code, detail);
    public static IResult TooMany(string code, string detail) => Problem(StatusCodes.Status429TooManyRequests, code, detail);
}
