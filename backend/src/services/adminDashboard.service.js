
const dashboardRepository = require("../repositories/adminDashboard.repository");

const toNumber = (value) => Number(value ?? 0);

const getDashboard = async () => {
    const [
        users,
        requests,
        resources,
        purchases,
        attention,
        activities,
        database,
    ] = await Promise.all([
        dashboardRepository.getUsersStats(),
        dashboardRepository.getRequestsStats(),
        dashboardRepository.getResourcesStats(),
        dashboardRepository.getPurchasesStats(),
        dashboardRepository.getRequestsRequiringAttention(),
        dashboardRepository.getRecentActivities(),
        dashboardRepository.checkDatabase(),
    ]);

    const totalResources = toNumber(resources.total_quantity);
    const allocatedResources = toNumber(resources.allocated_quantity);

    const allocationRate = totalResources > 0
        ? Math.round((allocatedResources / totalResources) * 100)
        : 0;

    return {
        stats: {
            users: {
                total: toNumber(users.total),
                active: toNumber(users.active),
                created_this_month: toNumber(users.created_this_month),
            },
            requests: {
                total: toNumber(requests.total),
                active: toNumber(requests.active),
                waiting_validation: toNumber(requests.waiting_validation),
                requiring_attention: toNumber(attention.total),
            },
            resources: {
                total: toNumber(resources.total),
                total_quantity: totalResources,
                available_quantity: toNumber(resources.available_quantity),
                allocated_quantity: allocatedResources,
                allocation_rate: allocationRate,
            },
            achats: {
                total: toNumber(purchases.total),
                in_progress: toNumber(purchases.in_progress),
            },
        },

        system: {
            database: {
                connected: true,
                name: database.database,
                checked_at: database.checked_at,
            },
        },

        activities: activities.map((activity) => ({
            id: activity.id,
            action: activity.action,
            entity_type: activity.entity_type,
            entity_id: activity.entity_id,
            description: activity.description,
            user_id: activity.user_id,
            user_name: [
                activity.first_name,
                activity.last_name,
            ].filter(Boolean).join(" ") || "Utilisateur inconnu",
            created_at: activity.created_at,
        })),

        generated_at: new Date().toISOString(),
    };
};

module.exports = {
    getDashboard,
};
