// Ensure supabase is loaded from CDN in index.html
const SUPABASE_URL = 'https://kklvtfuvxudckuxkoysc.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtrbHZ0ZnV2eHVkY2t1eGtveXNjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0Mjc1NzEsImV4cCI6MjA5MDAwMzU3MX0.SsBoGWSP81U6A_VR4XwsA8WafXjfO_opxeUHKFPtYvM';

export const supabase = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

// Auth Functions
export async function signUpUser(nickname, password) {
    if (!supabase) return { error: 'Supabase not initialized' };
    const email = `${nickname.trim().toLowerCase()}@aetherial.com`;
    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            data: { nickname: nickname.trim().toUpperCase(), highest_phase: 1 }
        }
    });
    return { data, error };
}

export async function signInUser(nickname, password) {
    if (!supabase) return { error: 'Supabase not initialized' };
    const email = `${nickname.trim().toLowerCase()}@aetherial.com`;
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
    });
    return { data, error };
}

export async function signOutUser() {
    if (!supabase) return;
    await supabase.auth.signOut();
}

export async function getCurrentUser() {
    if (!supabase) return null;
    const { data: { user } } = await supabase.auth.getUser();
    return user;
}

// Update Highest Phase for Cloud Save
export async function updateHighestPhase(phase) {
    if (!supabase) return false;
    try {
        const { error } = await supabase.auth.updateUser({
            data: { highest_phase: phase }
        });
        return !error;
    } catch (e) {
        console.error('Exception updating phase:', e);
        return false;
    }
}

// Check roles (Admin and Banned status)
export async function checkUserRoles(nickname) {
    if (!supabase || !nickname) return { isAdmin: false, isBanned: false };
    try {
        const { data, error } = await supabase
            .from('aetherial_leaderboard')
            .select('is_admin, is_banned')
            .eq('nickname', nickname.toUpperCase())
            .single();
        if (error || !data) return { isAdmin: false, isBanned: false };
        return { isAdmin: data.is_admin === true, isBanned: data.is_banned === true };
    } catch (e) {
        return { isAdmin: false, isBanned: false };
    }
}

// Promote another user to Admin
export async function promoteAdmin(targetNickname) {
    if (!supabase) return false;
    try {
        const { error } = await supabase
            .from('aetherial_leaderboard')
            .update({ is_admin: true })
            .eq('nickname', targetNickname.toUpperCase());
        return !error;
    } catch (e) {
        console.error('Error promoting admin:', e);
        return false;
    }
}

// Ban a user
export async function banUser(targetNickname) {
    if (!supabase) return false;
    try {
        const { error } = await supabase
            .from('aetherial_leaderboard')
            .update({ is_banned: true })
            .eq('nickname', targetNickname.toUpperCase());
        return !error;
    } catch (e) {
        console.error('Error banning user:', e);
        return false;
    }
}

// Delete a score from the leaderboard
export async function deleteScore(nicknameToDelete) {
    if (!supabase) return false;
    try {
        const { error } = await supabase
            .from('aetherial_leaderboard')
            .delete()
            .eq('nickname', nicknameToDelete.toUpperCase());
        return !error;
    } catch (e) {
        console.error('Error deleting score:', e);
        return false;
    }
}

// Wipe Leaderboard (Season Reset) - Only deletes non-admin scores
export async function wipeLeaderboard() {
    if (!supabase) return false;
    try {
        const { error } = await supabase
            .from('aetherial_leaderboard')
            .delete()
            .eq('is_admin', false);
        return !error;
    } catch (e) {
        console.error('Error wiping leaderboard:', e);
        return false;
    }
}

// Get Analytics
export async function getAnalytics() {
    if (!supabase) return { totalUsers: 0, avgPhase: 0, avgRT: 0 };
    try {
        const { data, error } = await supabase.from('aetherial_leaderboard').select('phase, avg_reaction_time');
        if (error || !data || data.length === 0) return { totalUsers: 0, avgPhase: 0, avgRT: 0 };
        
        const total = data.length;
        const sumPhase = data.reduce((acc, row) => acc + row.phase, 0);
        const sumRT = data.reduce((acc, row) => acc + row.avg_reaction_time, 0);
        
        return {
            totalUsers: total,
            avgPhase: (sumPhase / total).toFixed(1),
            avgRT: (sumRT / total).toFixed(2)
        };
    } catch (e) {
        return { totalUsers: 0, avgPhase: 0, avgRT: 0 };
    }
}

// Get Live Config
export async function getLiveConfig() {
    if (!supabase) return { time_limit_multiplier: 1.0, rotation_speed: 1.0 };
    try {
        const { data, error } = await supabase.from('aetherial_config').select('*').eq('id', 1).single();
        if (error || !data) return { time_limit_multiplier: 1.0, rotation_speed: 1.0 };
        return data;
    } catch (e) {
        return { time_limit_multiplier: 1.0, rotation_speed: 1.0 };
    }
}

// Update Live Config
export async function updateLiveConfig(timeMult, rotSpeed) {
    if (!supabase) return false;
    try {
        const { error } = await supabase
            .from('aetherial_config')
            .update({ time_limit_multiplier: timeMult, rotation_speed: rotSpeed })
            .eq('id', 1);
        return !error;
    } catch (e) {
        return false;
    }
}

// Database Functions
export async function submitScore(nickname, phase, accuracy, avgReactionTime) {
    if (!supabase) return false;
    
    try {
        const nick = nickname.toUpperCase();
        // Check existing score
        const { data: existing } = await supabase
            .from('aetherial_leaderboard')
            .select('*')
            .eq('nickname', nick)
            .single();
            
        if (existing) {
            // Only update if new score is better
            if (phase > existing.phase || (phase === existing.phase && avgReactionTime < existing.avg_reaction_time)) {
                const { error } = await supabase
                    .from('aetherial_leaderboard')
                    .update({ phase: phase, accuracy: accuracy, avg_reaction_time: avgReactionTime })
                    .eq('nickname', nick);
                if (error) console.error('Error updating score:', error);
                return !error;
            }
            return true; // Didn't beat personal best, but no error
        } else {
            const { error } = await supabase
                .from('aetherial_leaderboard')
                .insert([{ nickname: nick, phase: phase, accuracy: accuracy, avg_reaction_time: avgReactionTime }]);
            if (error) console.error('Error inserting score:', error);
            return !error;
        }
    } catch (e) {
        console.error('Exception submitting score:', e);
        return false;
    }
}

export async function getLeaderboard(limit = 10) {
    if (!supabase) return [];
    
    try {
        const { data, error } = await supabase
            .from('aetherial_leaderboard')
            .select('*')
            .order('phase', { ascending: false })
            .order('avg_reaction_time', { ascending: true })
            .limit(limit);
            
        if (error) {
            console.error('Error fetching leaderboard:', error);
            return [];
        }
        return data || [];
    } catch (e) {
        console.error('Exception fetching leaderboard:', e);
        return [];
    }
}
