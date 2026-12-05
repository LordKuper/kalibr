using Kalibr.UserManagement;

namespace Kalibr.Api;

/// <summary>
/// Runs administrator recovery with the deployment's application configuration and a private terminal.
/// </summary>
internal static class AdminRecoveryCommand
{
    public const string Name = "recover-admin";

    public static async Task<int> RunAsync(string[] args)
    {
        if (args is not [_, var accountIdText] || !Guid.TryParseExact(accountIdText, "D", out var accountId) || accountId == Guid.Empty)
        {
            Console.Error.WriteLine("Использование: dotnet Kalibr.Api.dll recover-admin <ID учётной записи в формате UUID>");
            return 2;
        }

        if (Console.IsOutputRedirected)
        {
            Console.Error.WriteLine("Откройте приватный интерактивный терминал для получения ссылки.");
            return 2;
        }

        try
        {
            var builder = WebApplication.CreateBuilder();
            builder.Logging.ClearProviders();
            builder.Services.AddApplication(builder.Configuration);
            await using var services = builder.Services.BuildServiceProvider();
            var link = await services.PrepareAdministratorRecoveryAsync(accountId);
            if (link is null)
            {
                Console.Error.WriteLine("Указанная учётная запись должна быть единственным действующим глобальным администратором.");
                return 1;
            }

            Console.WriteLine(link);
            return 0;
        }
        catch (Exception exception)
        {
            Console.Error.WriteLine($"Не удалось выдать ссылку восстановления ({exception.GetType().Name}). Проверьте конфигурацию и доступ к базе.");
            return 1;
        }
    }
}
