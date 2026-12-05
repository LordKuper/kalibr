using Kalibr.OrgStructure;
using Kalibr.Platform;
using Microsoft.EntityFrameworkCore;

namespace Kalibr.CareerFramework;

/// <summary>
/// Answers <see cref="IHrAssignments"/> from the unit HR assignments, on the request's database context, so a removal is saved and journaled
/// together with the caller's own change.
/// </summary>
internal sealed class HrAssignments(AppDbContext context, IEmployeeDirectory employees, ProcessRoles roles) : IHrAssignments
{
    /// <inheritdoc />
    public async Task<bool> MatchesNearestAsync(Guid unitId, Guid sourceUnitId, Guid employeeId, CancellationToken cancellationToken)
    {
        var ancestry = await employees.FindAncestryAsync(unitId, cancellationToken);
        var assigneeOf = await roles.AssigneesAsync([.. ancestry.Select(unit => unit.Id)], cancellationToken);
        return ProcessRoles.NearestAssigned(ancestry, assigneeOf)?.Id == sourceUnitId && assigneeOf[sourceUnitId] == employeeId;
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<string>> UnitNamesAsync(Guid employeeId, CancellationToken cancellationToken)
    {
        var unitIds = await context.Set<OrgUnitHr>()
            .Where(assignment => assignment.EmployeeId == employeeId)
            .Select(assignment => assignment.OrgUnitId)
            .ToListAsync(cancellationToken);
        if (unitIds.Count == 0)
        {
            return [];
        }

        var units = await employees.FindUnitsAsync(unitIds, cancellationToken);
        return [.. units.Values.Select(unit => unit.Name).Order(TextCollation.Comparer)];
    }

    /// <inheritdoc />
    public async Task RemoveAsync(Guid employeeId, CancellationToken cancellationToken) =>
        context.RemoveRange(await context.Set<OrgUnitHr>().Where(assignment => assignment.EmployeeId == employeeId).ToListAsync(cancellationToken));
}
