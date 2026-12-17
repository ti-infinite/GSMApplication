using GSMAuth.Abstractions;
using GSMAuth.Business.Services;
using Microsoft.Extensions.DependencyInjection;

namespace GSMAuth.Business;

public static class DependencyInjection
{
    public static IServiceCollection AddBusiness(this IServiceCollection services)
    {
        services.AddScoped<IAuthService, AuthService>();
        return services;
    }
}