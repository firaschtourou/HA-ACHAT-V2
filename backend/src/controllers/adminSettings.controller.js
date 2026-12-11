
const service = require("../services/adminSettings.service");

const getSettings = async (req, res, next) => {
    try {
        const result = await service.getSettings();

        return res.status(200).json({
            success: true,
            message: "Paramètres récupérés avec succès.",
            data: result.settings,
            updatedAt: result.updatedAt,
        });
    } catch (error) {
        return next(error);
    }
};

const saveSettings = async (req, res, next) => {
    try {
        const result = await service.saveSettings(req.body);

        return res.status(200).json({
            success: true,
            message: "Paramètres enregistrés avec succès.",
            data: result.settings,
            updatedAt: result.updatedAt,
        });
    } catch (error) {
        return next(error);
    }
};

const resetSettings = async (req, res, next) => {
    try {
        const result = await service.resetSettings();

        return res.status(200).json({
            success: true,
            message: "Paramètres réinitialisés avec succès.",
            data: result.settings,
            updatedAt: result.updatedAt,
        });
    } catch (error) {
        return next(error);
    }
};

const getSystemInfo = async (req, res, next) => {
    try {
        const data = await service.getSystemInfo();

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getSettings,
    saveSettings,
    resetSettings,
    getSystemInfo,
};
